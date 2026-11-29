// Helper Git bersama untuk Test Runner PROYEKIN dan Git Safety Checker.
// Hanya perintah BACA (rev-parse, diff, diff-tree, ls-remote, rev-list, ...) plus `git fetch` yang opsional dan non-destruktif.
// Tidak pernah menjalankan push, reset, checkout, stash, clean, add, atau commit.
import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";

// GIT_OPTIONAL_LOCKS=0: git tidak menulis ulang index secara oportunistik (status/diff tidak mengubah staging area).
// GIT_TERMINAL_PROMPT=0 / GCM_INTERACTIVE=never: tidak ada prompt kredensial yang menggantung; gagal = fail closed.
export const SAFE_GIT_ENV = {
  GIT_OPTIONAL_LOCKS: "0",
  GIT_TERMINAL_PROMPT: "0",
  GCM_INTERACTIVE: "never",
};

/** Subcommand yang tidak boleh pernah dijalankan oleh tool ini. Dijaga di satu tempat. */
const FORBIDDEN_SUBCOMMANDS = new Set(["push", "reset", "checkout", "switch", "restore", "stash", "clean", "add", "commit", "rm", "mv", "merge", "rebase", "update-ref", "tag", "worktree", "gc", "prune"]);

export class GitError extends Error {
  constructor(args, res) {
    super(`git ${args.join(" ")} gagal (exit ${res.status ?? "?"}): ${(res.stderr || res.error?.message || "").trim().slice(0, 500)}`);
    this.args = args;
    this.result = res;
  }
}

/** Subcommand pertama (melewati opsi global seperti -c key=val dan -C dir). */
function subcommandOf(args) {
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "-c" || a === "-C") {
      i++;
      continue;
    }
    if (a.startsWith("-")) continue;
    return a;
  }
  return "";
}

/**
 * Menjalankan git secara sinkron tanpa shell (aman untuk path berspasi/Unicode).
 * Output dibaca sebagai UTF-8; pemanggil memakai `-z` untuk daftar path.
 */
export function git(args, { cwd, allowFail = false, timeoutMs = 120000, env = {} } = {}) {
  const sub = subcommandOf(args);
  if (FORBIDDEN_SUBCOMMANDS.has(sub)) throw new Error(`Menolak menjalankan "git ${sub}": tool ini hanya membaca.`);
  // Jejak audit opsional (dipakai uji mandiri untuk membuktikan tidak ada push).
  if (process.env.PROYEKIN_GIT_TRACE) appendFileSync(process.env.PROYEKIN_GIT_TRACE, `${JSON.stringify(args)}\n`);
  const r = spawnSync("git", args, {
    cwd,
    env: { ...process.env, ...SAFE_GIT_ENV, ...env },
    timeout: timeoutMs,
    maxBuffer: 512 * 1024 * 1024,
    windowsHide: true,
  });
  const res = {
    status: r.status,
    stdout: r.stdout ? r.stdout.toString("utf8") : "",
    stderr: r.stderr ? r.stderr.toString("utf8") : "",
    error: r.error ?? null,
  };
  if (!allowFail && (res.error || res.status !== 0)) throw new GitError(args, res);
  return res;
}

/** Memecah output `--name-status -z` (diff / diff-tree) menjadi entri. R/C membawa dua path (asal lalu tujuan). */
export function parseNameStatusZ(out) {
  const parts = out.split("\0");
  if (parts.length && parts[parts.length - 1] === "") parts.pop();
  const entries = [];
  for (let i = 0; i < parts.length; ) {
    const status = parts[i++];
    if (!status) continue;
    const letter = status[0];
    if (letter === "R" || letter === "C") {
      const oldPath = parts[i++];
      const path = parts[i++];
      entries.push({ status, letter, oldPath, path });
    } else {
      entries.push({ status, letter, oldPath: null, path: parts[i++] });
    }
  }
  return entries;
}

/** Memecah output `-z` berisi path saja. */
export function parsePathsZ(out) {
  return out.split("\0").filter(Boolean);
}

export const CHANGE_TYPE_LABEL = {
  A: "ditambahkan",
  C: "disalin",
  D: "dihapus",
  M: "diubah",
  R: "diganti nama",
  T: "tipe berubah",
  U: "konflik (unmerged)",
  X: "tidak dikenal",
};
