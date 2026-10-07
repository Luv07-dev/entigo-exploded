#!/usr/bin/env node
/**
 * Entigo Connect.
 *
 * A tiny local helper that answers one question a web page is not allowed to
 * ask by itself: what is actually plugged into this computer?
 *
 *   node helper/connect.mjs
 *
 * It binds only to 127.0.0.1 on a random free port, prints a one-time pairing
 * code, and serves a read-only JSON list of USB devices. The site fetches that
 * list with the code, matches it against the library in the browser, and sends
 * nothing anywhere.
 *
 * There are no dependencies. Node 18 or newer.
 */
import { execFile } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { promises as fs } from "node:fs";
import { join } from "node:path";
import { platform } from "node:os";
import { promisify } from "node:util";

const run = promisify(execFile);

const HELPER_NAME = "entigo-connect";
const HELPER_VERSION = 1;
/** Unambiguous alphabet: no 0/O, 1/I/L, 5/S. */
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const REQUEST_TIMEOUT = 9000;

/* -------------------------------------------------------------------------- */
/*  Pairing                                                                   */
/* -------------------------------------------------------------------------- */

/** A short human-typed code is the whole security model: the helper is bound
 *  to loopback, so the code exists to stop other pages on the machine, not
 *  people on the network. */
export function pairingCode(length = 6) {
  const bytes = randomBytes(length);
  let code = "";
  for (let i = 0; i < length; i += 1) code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  return code;
}

/** Length-safe compare so a malformed query cannot throw. */
function codesMatch(expected, given) {
  if (typeof given !== "string") return false;
  const a = createHash("sha256").update(expected).digest();
  const b = createHash("sha256").update(given).digest();
  return a.equals(b);
}

/* -------------------------------------------------------------------------- */
/*  Collectors                                                                */
/* -------------------------------------------------------------------------- */

const HEX4 = (value) => String(value ?? "").replace(/^0x/i, "").toLowerCase().padStart(4, "0");

/**
 * macOS. `system_profiler -json` is one process and gives everything: vendor,
 * product, maker and the USB class bytes. Items nest, so walk it.
 */
async function collectDarwin() {
  const { stdout } = await run("system_profiler", ["SPUSBDataType", "-json"], {
    timeout: REQUEST_TIMEOUT,
    maxBuffer: 8 * 1024 * 1024,
  });
  const tree = JSON.parse(stdout);
  const found = [];

  const walk = (items) => {
    for (const item of items ?? []) {
      const vendor = item.vendor_id ?? item.bcdDevice;
      const product = item.product_id;
      if (vendor && product) {
        found.push({
          vendorId: HEX4(vendor),
          productId: HEX4(product),
          manufacturer: item.manufacturer ?? null,
          productName: item._name ?? null,
          deviceClass: item.b_device_class != null ? Number(item.b_device_class) : null,
        });
      }
      walk(item._items);
    }
  };
  walk(tree.SPUSBDataType?._items);

  return found;
}

/**
 * Linux. `lsusb` when it exists, and the kernel's own sysfs listing when it
 * does not — which is every container and most minimal installs. sysfs is
 * actually the better source: it carries the class byte, where a plain lsusb
 * line does not.
 */
async function collectLinux(root = "/sys/bus/usb/devices") {
  try {
    const { stdout } = await run("lsusb", [], { timeout: REQUEST_TIMEOUT, maxBuffer: 1024 * 1024 });
    return stdout
      .split("\n")
      .map((line) => line.match(/ID\s+([0-9a-fA-F]{4}):([0-9a-fA-F]{4})\s+(.*)$/))
      .filter(Boolean)
      .map((match) => ({
        vendorId: HEX4(match[1]),
        productId: HEX4(match[2]),
        manufacturer: null,
        productName: match[3]?.trim() || null,
        deviceClass: null,
      }));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  const entries = await fs.readdir(root).catch(() => []);
  const rows = await Promise.all(
    // Device directories have no colon; interface directories (1-2:1.0) do.
    entries
      .filter((entry) => !entry.includes(":"))
      .map(async (entry) => {
        const read = async (name) => {
          try {
            return (await fs.readFile(join(root, entry, name), "utf8")).trim();
          } catch {
            return null;
          }
        };
        const [vendorId, productId, manufacturer, productName, deviceClass] = await Promise.all([
          read("idVendor"),
          read("idProduct"),
          read("manufacturer"),
          read("product"),
          read("bDeviceClass"),
        ]);
        if (!vendorId || !productId) return null;
        return {
          vendorId: HEX4(vendorId),
          productId: HEX4(productId),
          manufacturer: manufacturer || null,
          productName: productName || null,
          deviceClass: deviceClass != null ? Number(deviceClass) : null,
        };
      }),
  );
  return rows.filter(Boolean);
}

/**
 * Windows. PnP through PowerShell, asked for JSON so no fragile parsing: every
 * present device whose instance path carries VID_/PID_.
 */
async function collectWindows() {
  const script = [
    "$ErrorActionPreference='SilentlyContinue';",
    "Get-PnpDevice -PresentOnly",
    "| Where-Object { $_.InstanceId -match 'VID_[0-9A-F]{4}&PID_' }",
    "| Select-Object Class,Manufacturer,FriendlyName,InstanceId",
    "| ConvertTo-Json -Compress -Depth 3",
  ].join(" ");
  const { stdout } = await run("powershell", ["-NoProfile", "-Command", script], {
    timeout: REQUEST_TIMEOUT,
    maxBuffer: 8 * 1024 * 1024,
  });

  const rows = stdout.trim() ? JSON.parse(stdout) : [];
  const list = Array.isArray(rows) ? rows : [rows];

  return list
    .map((row) => {
      const ids = /VID_([0-9A-F]{4})&PID_([0-9A-F]{4})/i.exec(row.InstanceId ?? "");
      if (!ids) return null;
      return {
        vendorId: HEX4(ids[1]),
        productId: HEX4(ids[2]),
        manufacturer: row.Manufacturer ?? null,
        productName: row.FriendlyName ?? null,
        deviceClass: row.Class ?? null,
      };
    })
    .filter(Boolean);
}

// Keyed by `platform()`, which is lowercase: linux, darwin, win32.
const COLLECTORS = { darwin: collectDarwin, linux: collectLinux, win32: collectWindows };

export async function collectDevices(sysfsRoot) {
  const collector = COLLECTORS[platform()];
  if (!collector) {
    throw new Error(`no device collector for ${platform()}`);
  }
  const devices = await collector(sysfsRoot);
  return devices.sort((a, b) => (a.vendorId + a.productId).localeCompare(b.vendorId + b.productId));
}

/* -------------------------------------------------------------------------- */
/*  Server                                                                    */
/* -------------------------------------------------------------------------- */

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  // Chrome asks this before letting a public page talk to a private address.
  "Access-Control-Allow-Private-Network": "true",
};

function respond(response, status, body) {
  const payload = JSON.stringify(body);
  response.writeHead(status, {
    ...CORS,
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  response.end(payload);
}

export function startHelper({ code, log = console.log } = {}) {
  const expected = code ?? pairingCode();

  const server = createServer(async (request, response) => {
    if (request.method === "OPTIONS") {
      response.writeHead(204, CORS);
      response.end();
      return;
    }
    if (request.method !== "GET") {
      respond(response, 405, { error: "read-only" });
      return;
    }

    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    if (!codesMatch(expected, url.searchParams.get("code"))) {
      respond(response, 401, { error: "pairing code required" });
      return;
    }

    if (url.pathname === "/ping") {
      respond(response, 200, { helper: HELPER_NAME, version: HELPER_VERSION });
      return;
    }
    if (url.pathname === "/devices") {
      try {
        const devices = await collectDevices();
        respond(response, 200, {
          helper: HELPER_NAME,
          version: HELPER_VERSION,
          platform: platform(),
          count: devices.length,
          devices,
        });
      } catch (error) {
        respond(response, 500, {
          helper: HELPER_NAME,
          error: error instanceof Error ? error.message : String(error),
        });
      }
      return;
    }
    respond(response, 404, { error: "not found" });
  });

  return new Promise((resolve) => {
    // Port 0: the kernel picks a free one, which is the point — nothing else
    // can be guessed into colliding with it.
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, port, code: expected });
    });
  });
}

/* -------------------------------------------------------------------------- */
/*  Entry point                                                               */
/* -------------------------------------------------------------------------- */

const invokedDirectly = process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop());

if (invokedDirectly) {
  const { server, port, code } = await startHelper();
  const line = "─".repeat(46);
  console.log("");
  console.log(line);
  console.log("  Entigo Connect");
  console.log("");
  console.log(`  URL     http://127.0.0.1:${port}`);
  console.log(`  Code    ${code}`);
  console.log("");
  console.log("  Type both into the site's 'Enable full scan' card.");
  console.log("  Read-only. Nothing leaves this machine.");
  console.log(line);
  console.log("");

  const stop = () => {
    server.close(() => process.exit(0));
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}
