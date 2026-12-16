import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve, sep } from "node:path";
export interface StorageAdapter {
  save(organizationId: string, fileId: string, bytes: Buffer): Promise<string>;
  read(storageKey: string): Promise<Buffer>;
}
export class LocalStorageAdapter implements StorageAdapter {
  private readonly root = resolve(process.cwd(), "storage", "uploads");
  async save(organizationId: string, fileId: string, bytes: Buffer) {
    if (!/^[0-9a-f-]{36}$/i.test(organizationId) || !/^[0-9a-f-]{36}$/i.test(fileId)) throw new Error("Invalid storage identifier");
    await mkdir(join(this.root, organizationId), { recursive: true });
    const key = organizationId + "/" + fileId;
    await writeFile(join(this.root, key), bytes, { flag: "wx" });
    return key;
  }
  async read(storageKey: string) {
    const parts = storageKey.split("/");
    if (parts.length !== 2 || !/^[0-9a-f-]{36}$/i.test(parts[0] || "") || !/^[0-9a-f-]{36}$/i.test(parts[1] || "")) throw new Error("Invalid storage key");
    const path = resolve(this.root, ...parts);
    if (!path.startsWith(this.root + sep)) throw new Error("Storage path outside root");
    return readFile(path);
  }
}
export const storage = new LocalStorageAdapter();
