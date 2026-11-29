// Git Safety Checker PROYEKIN — hanya MEMERIKSA dan MELAPORKAN. Tidak pernah push, unstage, menghapus, atau memulihkan file.
//
//   npm run check:git-safety:staged   → mode PRE-COMMIT: hanya staging area (index).
//   npm run check:git-safety:push     → mode PRE-PUSH: SELURUH rentang commit keluar terhadap branch remote saat ini,
//                                       setiap commit diperiksa satu per satu (bukan hanya HEAD).
//
// Opsi CLI: staged|push [--json] [--cwd <dir>] [--remote <nama>] [--branch <nama>] [--expect-branch <nama>] [--no-fetch]
// Exit code: 0 = bersih/lolos, 1 = DIBLOKIR (gambar terlarang ditemukan), 2 = ERROR / fail closed (status Git tidak pasti).
//
// Ekstensi terlarang (tanpa membedakan huruf besar/kecil): .png .jpg .jpeg .gif .webp .bmp
// SVG tidak otomatis dianggap screenshot: dilaporkan sebagai catatan untuk dievaluasi sesuai konteks.
// Penghapusan file gambar (D) tidak menambah gambar ke riwayat sehingga tidak memblokir; tetap dicantumkan sebagai catatan.
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CHANGE_TYPE_LABEL, git, parseNameStatusZ } from "./git.mjs";

export const PROHIBITED_EXTENSIONS = [".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp"];
export const EXIT = { CLEAN: 0, BLOCKED: 1, ERROR: 2 };

/** Ekstensi terlarang dari sebuah path (huruf kecil), atau null. Hanya ekstensi terakhir yang dinilai. */
export function prohibitedExt(path) {
  if (!path) return null;
  const base = path.split("/").pop() ?? "";
  const m = /\.[^.]+$/.exec(base);
  if (!m) return null;
  const ext = m[0].toLowerCase();
  return PROHIBITED_EXTENSIONS.includes(ext) ? ext : null;
}

/** Mengelompokkan entri name-status menjadi pelanggaran, penghapusan gambar, dan catatan SVG. */
export function classifyEntries(entries) {
  const offenders = [];
  const deletions = [];
  const svg = [];
  for (const e of entries) {
    const extNew = prohibitedExt(e.path);
    const extOld = e.oldPath ? prohibitedExt(e.oldPath) : null;
    if (e.letter === "D") {
      if (extNew) deletions.push({ changeType: "D", path: e.path, ext: extNew });
      continue;
    }
    if (extNew || extOld) {
      offenders.push({
        changeType: e.letter,
        status: e.status,
        path: e.path,
        oldPath: e.oldPath,
        ext: extNew ?? extOld,
        reason: extNew ? `ekstensi ${extNew}` : `berasal dari file gambar ${e.oldPath} (${extOld})`,
      });
    } else if (/\.svg$/i.test(e.path)) {
      svg.push({ changeType: e.letter, path: e.path });
    }
  }
  return { offenders, deletions, svg };
}

function repoInfo(cwd) {
  const root = git(["rev-parse", "--show-toplevel"], { cwd }).stdout.trim();
  const branch = git(["branch", "--show-current"], { cwd }).stdout.trim();
  const headRes = git(["rev-parse", "--verify", "-q", "HEAD"], { cwd, allowFail: true });
  return { root, branch, head: headRes.status === 0 ? headRes.stdout.trim() : null };
}

/** MODE 1 — PRE-COMMIT. Membaca staging area saja; tidak mengubah index. */
export function checkStaged({ cwd = process.cwd() } = {}) {
  const result = {
    mode: "staged",
    status: "ERROR",
    checkedAt: new Date().toISOString(),
    repoRoot: null,
    branch: null,
    head: null,
    stagedCount: 0,
    staged: [],
    offenders: [],
    deletions: [],
    svg: [],
    error: null,
  };
  try {
    const info = repoInfo(cwd);
    Object.assign(result, { repoRoot: info.root, branch: info.branch || null, head: info.head });
    // Tanpa HEAD (repo baru) `diff --cached` dibandingkan dengan pohon kosong.
    const args = ["diff", "--cached", "--name-status", "-z", "-M", "--no-ext-diff"];
    if (!info.head) args.push("4b825dc642cb6eb9a060e54bf8d69288fbee4904"); // pohon kosong Git
    const entries = parseNameStatusZ(git(args, { cwd }).stdout);
    const c = classifyEntries(entries);
    Object.assign(result, {
      stagedCount: entries.length,
      staged: entries.map((e) => ({ changeType: e.letter, path: e.path, oldPath: e.oldPath })),
      offenders: c.offenders,
      deletions: c.deletions,
      svg: c.svg,
      status: c.offenders.length ? "BLOCKED" : "CLEAN",
    });
  } catch (error) {
    result.status = "ERROR";
    result.error = error.message;
  }
  return result;
}

/** MODE 2 — PRE-PUSH. Memeriksa SETIAP commit keluar (remote..HEAD), berurutan dari yang tertua. Fail closed. */
export function checkPush({ cwd = process.cwd(), remote = "origin", branch, expectBranch, fetch = true } = {}) {
  const result = {
    mode: "push",
    status: "ERROR",
    checkedAt: new Date().toISOString(),
    repoRoot: null,
    branch: null,
    remote,
    remoteUrl: null,
    remoteRef: null,
    remoteSha: null,
    remoteTrackingSha: null,
    localHead: null,
    fetched: false,
    outgoingCount: 0,
    commits: [],
    offenders: [],
    deletions: [],
    svg: [],
    notes: [],
    error: null,
  };
  const failClosed = (msg) => {
    result.status = "ERROR";
    result.error = msg;
    return result;
  };
  try {
    const info = repoInfo(cwd);
    result.repoRoot = info.root;
    if (!info.branch) return failClosed("HEAD terlepas (detached). Push hanya dari branch bernama; tidak dapat menentukan branch remote.");
    if (!info.head) return failClosed("Repositori belum memiliki commit HEAD.");
    if (branch && branch !== info.branch)
      return failClosed(`Branch yang diminta (${branch}) berbeda dari branch aktif (${info.branch}). Skrip push mendorong HEAD branch aktif.`);
    if (expectBranch && info.branch !== expectBranch)
      return failClosed(`Branch aktif "${info.branch}" bukan branch yang diizinkan untuk push ("${expectBranch}").`);
    result.branch = info.branch;
    result.localHead = info.head;
    result.remoteRef = `refs/heads/${info.branch}`;

    const urlRes = git(["remote", "get-url", remote], { cwd, allowFail: true });
    if (urlRes.status !== 0) return failClosed(`Remote "${remote}" tidak ditemukan.`);
    result.remoteUrl = urlRes.stdout.trim();

    // 1–2. SHA dasar remote yang sebenarnya, dibaca langsung dari remote (tidak bergantung pada ref lokal yang bisa usang).
    const ls = git(["ls-remote", remote, result.remoteRef], { cwd, allowFail: true, timeoutMs: 90000 });
    if (ls.error || ls.status !== 0)
      return failClosed(`Tidak dapat membaca branch remote (${remote} ${result.remoteRef}). Periksa jaringan/kredensial. Detail: ${(ls.stderr || ls.error?.message || "").trim().slice(0, 300)}`);
    const line = ls.stdout.split(/\r?\n/).map((l) => l.split("\t")).find((p) => p[1] === result.remoteRef);
    if (!line || !/^[0-9a-f]{40,64}$/.test(line[0]))
      return failClosed(`Branch ${result.remoteRef} tidak ada di remote "${remote}". Push pertama sebuah branch butuh keputusan Owner; pemeriksaan tidak dapat menentukan dasar remote.`);
    result.remoteSha = line[0];

    const tracking = git(["rev-parse", "--verify", "-q", `refs/remotes/${remote}/${info.branch}`], { cwd, allowFail: true });
    if (tracking.status === 0) {
      result.remoteTrackingSha = tracking.stdout.trim();
      if (result.remoteTrackingSha !== result.remoteSha)
        result.notes.push(`Ref lokal ${remote}/${info.branch} (${result.remoteTrackingSha.slice(0, 12)}) usang; dasar yang dipakai adalah SHA remote aktual ${result.remoteSha.slice(0, 12)}.`);
    }

    const hasCommit = () => git(["cat-file", "-e", `${result.remoteSha}^{commit}`], { cwd, allowFail: true }).status === 0;
    if (!hasCommit()) {
      if (!fetch) return failClosed(`Commit remote ${result.remoteSha} belum ada di repositori lokal dan --no-fetch diberikan.`);
      // Fetch non-destruktif: hanya FETCH_HEAD/ref remote-tracking yang diperbarui; working tree, index, dan branch lokal tidak disentuh.
      const f = git(["fetch", "--no-tags", remote, result.remoteRef], { cwd, allowFail: true, timeoutMs: 300000 });
      result.fetched = true;
      if (f.error || f.status !== 0) return failClosed(`Fetch ${remote} ${result.remoteRef} gagal: ${(f.stderr || f.error?.message || "").trim().slice(0, 300)}`);
      const fetchedSha = git(["rev-parse", "--verify", "-q", "FETCH_HEAD"], { cwd, allowFail: true }).stdout.trim();
      if (fetchedSha !== result.remoteSha) return failClosed(`Remote berubah selama pemeriksaan (ls-remote ${result.remoteSha}, fetch ${fetchedSha}). Ulangi pemeriksaan.`);
      if (!hasCommit()) return failClosed(`Commit remote ${result.remoteSha} tetap tidak tersedia setelah fetch.`);
    }

    // 3. Dasar remote harus leluhur HEAD lokal.
    if (result.remoteSha === info.head) {
      result.status = "CLEAN";
      result.notes.push("Remote sudah sama dengan HEAD lokal: tidak ada commit keluar (push tidak diperlukan).");
      return result;
    }
    const anc = git(["merge-base", "--is-ancestor", result.remoteSha, info.head], { cwd, allowFail: true });
    if (anc.status === 1) {
      const behind = git(["merge-base", "--is-ancestor", info.head, result.remoteSha], { cwd, allowFail: true }).status === 0;
      return failClosed(
        behind
          ? `Branch lokal TERTINGGAL dari remote (HEAD ${info.head.slice(0, 12)} adalah leluhur ${result.remoteSha.slice(0, 12)}). Tidak ada yang aman untuk di-push.`
          : `Branch lokal dan remote BERCABANG (diverged): ${result.remoteSha.slice(0, 12)} bukan leluhur HEAD ${info.head.slice(0, 12)}. Jangan force-push; sinkronkan secara manual dengan persetujuan Owner.`,
      );
    }
    if (anc.status !== 0) return failClosed(`Tidak dapat memeriksa hubungan leluhur: ${anc.stderr.trim().slice(0, 300)}`);

    // 4–5. Seluruh rentang keluar, urut kronologis (induk sebelum anak).
    const revs = git(["rev-list", "--reverse", "--topo-order", `${result.remoteSha}..${info.head}`], { cwd }).stdout.split(/\r?\n/).filter(Boolean);
    if (!revs.length) return failClosed("Rentang commit keluar kosong padahal HEAD berbeda dari remote; riwayat tidak dapat dipastikan.");
    if (revs[revs.length - 1] !== info.head) return failClosed("Commit terakhir dalam rentang bukan HEAD; riwayat tidak dapat dipastikan.");
    result.outgoingCount = revs.length;

    // 6–8. Periksa perubahan di SETIAP commit keluar.
    revs.forEach((sha, i) => {
      const [parentsRaw, subject] = git(["show", "-s", "--no-show-signature", "--format=%P%x00%s", sha], { cwd }).stdout.replace(/\r?\n$/, "").split("\0");
      const parents = parentsRaw.split(" ").filter(Boolean);
      const args = ["diff-tree", "-r", "-z", "--no-commit-id", "--name-status", "-M", "--no-ext-diff"];
      // Commit akar: semua file sebagai tambahan. Merge: dibandingkan dengan induk pertama (konservatif: semua yang dibawa masuk ikut dinilai).
      if (parents.length === 0) args.push("--root", sha);
      else args.push(parents[0], sha);
      const entries = parseNameStatusZ(git(args, { cwd }).stdout);
      const c = classifyEntries(entries);
      const commit = {
        index: i + 1,
        sha,
        subject,
        parents,
        isMerge: parents.length > 1,
        isLatest: i === revs.length - 1,
        changedPaths: entries.length,
        offenderCount: c.offenders.length,
      };
      result.commits.push(commit);
      for (const o of c.offenders) result.offenders.push({ commitIndex: commit.index, sha, subject, isLatest: commit.isLatest, ...o });
      for (const d of c.deletions) result.deletions.push({ commitIndex: commit.index, sha, subject, ...d });
      for (const s of c.svg) result.svg.push({ commitIndex: commit.index, sha, subject, ...s });
    });

    result.status = result.offenders.length ? "BLOCKED" : "CLEAN";
    if (result.offenders.length && result.offenders.every((o) => !o.isLatest))
      result.notes.push("Commit terbaru bersih, tetapi commit LEBIH LAMA dalam rentang keluar berisi gambar terlarang. Push tetap diblokir.");
  } catch (error) {
    return failClosed(error.message);
  }
  return result;
}

export function exitCodeFor(result) {
  return result.status === "CLEAN" ? EXIT.CLEAN : result.status === "BLOCKED" ? EXIT.BLOCKED : EXIT.ERROR;
}

const short = (sha) => (sha ? sha.slice(0, 12) : "-");
const fmtChange = (o) => `${o.changeType}  ${o.oldPath ? `${o.oldPath} -> ` : ""}${o.path}  [${CHANGE_TYPE_LABEL[o.changeType] ?? o.changeType}; ${o.reason ?? o.ext}]`;

export function formatResult(r) {
  const out = [];
  const title = r.mode === "staged" ? "GIT SAFETY — PRE-COMMIT (staging area)" : "GIT SAFETY — PRE-PUSH (seluruh commit keluar)";
  out.push(title, "=".repeat(title.length));
  out.push(`Repo        : ${r.repoRoot ?? "-"}`);
  out.push(`Branch      : ${r.branch ?? "(tidak diketahui / detached)"}`);
  if (r.mode === "staged") {
    out.push(`HEAD        : ${r.head ?? "(belum ada commit)"}`);
    out.push(`Path staged : ${r.stagedCount}`);
  } else {
    out.push(`Remote      : ${r.remote} ${r.remoteUrl ?? ""}`);
    out.push(`Dasar remote: ${r.remoteSha ?? "-"}${r.fetched ? " (fetch dilakukan)" : ""}`);
    out.push(`HEAD lokal  : ${r.localHead ?? "-"}`);
    out.push(`Commit keluar: ${r.outgoingCount}`);
    for (const c of r.commits) out.push(`  ${String(c.index).padStart(3)}. ${short(c.sha)} ${c.isMerge ? "[merge] " : ""}${c.offenderCount ? `✗ ${c.offenderCount} gambar` : "✓"}  ${c.subject}${c.isLatest ? "  (terbaru)" : ""}`);
  }
  out.push("");
  if (r.status === "ERROR") {
    out.push("HASIL: ERROR — FAIL CLOSED. Status Git tidak dapat dipastikan; perlakukan sebagai DIBLOKIR.");
    out.push(`Alasan: ${r.error}`);
    out.push("Tidak ada file, index, atau riwayat yang diubah. Laporkan ke Owner; jangan lakukan pemulihan destruktif.");
  } else if (r.status === "BLOCKED") {
    out.push(`HASIL: DIBLOKIR — ${r.offenders.length} perubahan gambar terlarang ditemukan:`);
    for (const o of r.offenders) {
      if (r.mode === "push") out.push(`  commit #${o.commitIndex} ${short(o.sha)} "${o.subject}"`);
      out.push(`    ${fmtChange(o)}`);
    }
    out.push("");
    out.push(
      r.mode === "staged"
        ? "Commit TIDAK boleh dibuat. Checker tidak mengubah staging area; keputusan unstage ada di tangan Owner (jangan hapus file lokal)."
        : "Push TIDAK boleh dijalankan. Checker tidak mengubah riwayat; perbaikan riwayat butuh persetujuan Owner (tanpa force-push).",
    );
  } else {
    out.push(r.mode === "staged" ? "HASIL: BERSIH — tidak ada gambar terlarang di staging area." : "HASIL: BERSIH — tidak ada gambar terlarang di seluruh commit keluar.");
  }
  if (r.deletions?.length) {
    out.push("", "Catatan — penghapusan file gambar (tidak memblokir):");
    for (const d of r.deletions) out.push(`  ${r.mode === "push" ? `#${d.commitIndex} ${short(d.sha)} ` : ""}D  ${d.path}`);
  }
  if (r.svg?.length) {
    out.push("", "Catatan — file SVG (evaluasi sesuai konteks; tidak otomatis dianggap screenshot):");
    for (const s of r.svg) out.push(`  ${r.mode === "push" ? `#${s.commitIndex} ${short(s.sha)} ` : ""}${s.changeType}  ${s.path}`);
  }
  for (const n of r.notes ?? []) out.push("", `Catatan: ${n}`);
  out.push("", "Checker ini hanya membaca. Tidak ada push, unstage, penghapusan, atau pemulihan yang dilakukan.");
  return out.join("\n");
}

function parseArgs(argv) {
  const opts = { mode: argv[0], json: false, fetch: true };
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--json") opts.json = true;
    else if (a === "--no-fetch") opts.fetch = false;
    else if (["--cwd", "--remote", "--branch", "--expect-branch"].includes(a)) {
      const v = argv[++i];
      if (v === undefined) throw new Error(`Opsi ${a} butuh nilai.`);
      opts[a.slice(2).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase())] = v;
    } else throw new Error(`Opsi tidak dikenal: ${a}`);
  }
  if (!["staged", "push"].includes(opts.mode)) throw new Error('Mode harus "staged" atau "push".');
  return opts;
}

const isMain = (() => {
  try {
    return resolve(process.argv[1] ?? "").toLowerCase() === fileURLToPath(import.meta.url).toLowerCase();
  } catch {
    return false;
  }
})();

if (isMain) {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`GALAT: ${error.message}`);
    console.error("Pemakaian: node scripts/test-runner/git-safety.mjs staged|push [--json] [--cwd <dir>] [--remote <nama>] [--branch <nama>] [--expect-branch <nama>] [--no-fetch]");
    process.exit(EXIT.ERROR);
  }
  const cwd = opts.cwd ? resolve(opts.cwd) : process.cwd();
  const result =
    opts.mode === "staged" ? checkStaged({ cwd }) : checkPush({ cwd, remote: opts.remote, branch: opts.branch, expectBranch: opts.expectBranch, fetch: opts.fetch });
  console.log(opts.json ? JSON.stringify(result, null, 2) : formatResult(result));
  process.exit(exitCodeFor(result));
}
