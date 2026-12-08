// The moving skies behind the dataroom's logged-out screen (src/os/LockSky.tsx; Dom: "Use these moving
// backgrounds on rotation (they'll need to be optimised to play at high quality without long loading times)").
//
//   node tools/lock-skies.mjs <folder> [--seconds 24] [--force]
//
// Every video in the folder (.mov, .mp4, .m4v, .webm: Apple's are 4K HEVC, often 10-bit HDR, sometimes very long
// and sometimes slow motion at 240 frames a second) is made into what a browser can fetch quickly and play
// everywhere, in public/lock/:
//   <id>-1080.webm, <id>-1080.mp4   VP9 for the browsers that have it (smaller for the same look), and H.264
//                                   for Safari and the rest; 1080 high, as wide as the picture is
//   <id>-720.webm, <id>-720.mp4     the same for a small screen or a slow connection
//   <id>.jpg                        the first frame, 1920 across: shown while the video comes, and instead of
//                                   it where motion is turned down
// and then src/data/lock-skies.ts is written again from what is in public/lock (with, for each, a tiny blurred
// copy of the first frame to show before anything is fetched, and its average colour). <id> is the file's name
// in small letters and hyphens. Commit the manifest and the files in public/lock together.
//
// Only the first 24 seconds of a clip are kept (all of it, if it is shorter): the screen fades from one sky to
// the next as each ends, so a long clip would only be a long download. The sound is left out, and the frames
// are 30 a second at most (a slow-motion clip is played at its own speed, not slowed). HDR is tone-mapped to
// ordinary BT.709, which is what a browser shows a plain video in: an HDR clip copied as it is looks grey and
// washed out in most of them. Each 1080 file should come out at 4 to 9 MB; one over 12 MB is said.
//
// Running it again is safe: a clip whose files are already there and newer than it is passed over (--force makes
// them again). The folder is read as data: nothing in it is run, and each path is handed to ffmpeg as an argument
// of its own, never through a shell.
//
//   --out <dir>       write the files somewhere other than public/lock (the checks do: tests/checks/lock-sky.cjs)
//   --no-manifest     leave src/data/lock-skies.ts as it is
//
// It needs ffmpeg and ffprobe with libx264, libvpx-vp9 and zscale (Homebrew's ffmpeg has them all), and uses
// ImageMagick, where there is one, to save the poster as a progressive JPEG.
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const MANIFEST = join(root, 'src', 'data', 'lock-skies.ts')

const args = process.argv.slice(2)
const flag = (name) => {
  const at = args.indexOf(name)
  if (at < 0) return null
  const value = args[at + 1]
  args.splice(at, 2)
  return value ?? ''
}
const seconds = Number(flag('--seconds') ?? 24)
const outArg = flag('--out')
const force = args.includes('--force')
const manifest = !args.includes('--no-manifest')
const folder = args.find((a) => !a.startsWith('--'))
if (!folder || !(seconds > 0)) {
  console.error('usage: node tools/lock-skies.mjs <folder> [--seconds 24] [--force] [--out <dir>] [--no-manifest]')
  process.exit(2)
}
const from = resolve(folder)
const out = resolve(outArg || join(root, 'public', 'lock'))
mkdirSync(out, { recursive: true })

const VIDEO = new Set(['.mov', '.mp4', '.m4v', '.webm'])
const MB = 1024 * 1024
/** Over this, a 1080 file is too slow to come on a phone's connection, and is said (and the WebM made again smaller). */
const TOO_BIG = 12 * MB

/** ffmpeg, with its arguments as a list, quietly; its own words only if it fails. */
const ffmpeg = (list) => {
  const run = spawnSync('ffmpeg', ['-hide_banner', '-nostdin', '-loglevel', 'error', '-y', ...list], { stdio: ['ignore', 'ignore', 'pipe'], maxBuffer: 64 * MB })
  if (run.status !== 0) throw new Error(`ffmpeg failed: ${String(run.stderr).trim().split('\n').slice(-6).join('\n')}`)
}
const probe = (file) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,avg_frame_rate,r_frame_rate,color_transfer,color_primaries,color_space,duration:format=duration', '-of', 'json', file], { maxBuffer: 16 * MB }).toString())
/** ImageMagick, where it is installed: ffmpeg cannot write a progressive JPEG, which shows whole at once and sharpens as it comes. */
const magick = ['magick', 'convert'].find((name) => spawnSync(name, ['-version'], { stdio: 'ignore' }).status === 0)

const rate = (text) => {
  const [a, b] = String(text || '0/1').split('/').map(Number)
  return b ? a / b : a || 0
}
const sizeOf = (file) => (existsSync(file) ? statSync(file).size : 0)
const mb = (bytes) => `${(bytes / MB).toFixed(1)} MB`
const slug = (name) =>
  basename(name, extname(name))
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '') || 'sky'

const FILES = (id) => [`${id}-1080.mp4`, `${id}-1080.webm`, `${id}-720.mp4`, `${id}-720.webm`, `${id}.jpg`]

/** The filters that bring a clip to ordinary BT.709 at a given height (never larger than it is), 8 bits, at `fps`. */
function filters(info, height, fps) {
  const tall = Math.min(height, info.height || height)
  const steps = []
  if (fps) steps.push(`fps=${fps}`)
  // (made smaller first: tone-mapping a 4K frame costs four times what a 1080 one does)
  steps.push(`scale=-2:${tall}:flags=lanczos`)
  const hdr = info.color_transfer === 'smpte2084' || info.color_transfer === 'arib-std-b67'
  if (hdr) {
    // Light as it is, then Hable's curve down to the range of an ordinary screen, then BT.709 again, dithered so
    // that a sky's long gradients do not band
    const matrix = info.color_space === 'bt2020c' ? 'bt2020c' : 'bt2020nc'
    steps.push(`zscale=tin=${info.color_transfer}:min=${matrix}:pin=bt2020:rin=tv:t=linear:npl=100`, 'format=gbrpf32le', 'zscale=p=bt709', 'tonemap=tonemap=hable:desat=0', 'zscale=t=bt709:m=bt709:r=tv:d=error_diffusion', 'format=yuv420p')
  } else if (info.color_space && !['bt709', 'unknown'].includes(info.color_space)) {
    // (an ordinary clip in another matrix, as an old SD one is: read as it says it is)
    const prim = info.color_primaries && info.color_primaries !== 'unknown' ? `:pin=${info.color_primaries}:p=bt709` : ''
    steps.push(`zscale=min=${info.color_space}:m=bt709${prim}:d=error_diffusion`, 'format=yuv420p')
  } else steps.push('format=yuv420p')
  return steps.join(',')
}

const COLOUR = ['-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv']

/** One clip: its five files, made from a single tone-mapped copy so that the 4K source is read only once. */
function make(file, id) {
  const info = probe(file)
  const stream = info.streams?.[0]
  if (!stream) throw new Error('no video in it')
  const length = Number(stream.duration) || Number(info.format?.duration) || seconds
  const take = Math.min(seconds, length)
  const own = rate(stream.avg_frame_rate) || rate(stream.r_frame_rate) || 30
  const fps = own > 30.5 ? 30 : 0
  const frames = Math.round((fps || own) * 2)
  const hdr = stream.color_transfer === 'smpte2084' || stream.color_transfer === 'arib-std-b67'
  console.log(`${basename(file)} -> ${id}: ${stream.width}x${stream.height}, ${own.toFixed(2)} fps, ${length.toFixed(1)} s${hdr ? `, HDR (${stream.color_transfer}), tone-mapped` : ''}; keeping ${take.toFixed(1)} s`)

  const work = mkdtempSync(join(tmpdir(), 'lock-sky-'))
  try {
    // The copy everything else is made from: 1080 high, SDR, nearly lossless
    const master = join(work, 'master.mkv')
    ffmpeg(['-t', String(take), '-i', file, '-map', '0:v:0', '-an', '-sn', '-dn', '-vf', filters(stream, 1080, fps), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '8', '-pix_fmt', 'yuv420p', ...COLOUR, master])
    for (const tall of [1080, 720]) {
      // (never larger than the clip is: a small clip's 720 is the 1080 again)
      const scale = tall === 1080 || tall >= (stream.height || 0) ? [] : ['-vf', `scale=-2:${tall}:flags=lanczos`]
      const mp4 = join(out, `${id}-${tall}.mp4`)
      // H.264, held to a rate that keeps 24 seconds under about 9 MB (3 Mbit/s at 1080) while it looks as it should
      ffmpeg(['-i', master, ...scale, '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', '22', '-maxrate', tall === 1080 ? '3M' : '1.5M', '-bufsize', tall === 1080 ? '6M' : '3M', '-g', String(frames), '-keyint_min', String(frames), '-sc_threshold', '0', '-pix_fmt', 'yuv420p', ...COLOUR, '-an', '-movflags', '+faststart', mp4])
      const webm = join(out, `${id}-${tall}.webm`)
      // VP9 at a constant quality: as small as the picture lets it be, which for a calm sky is far under the MP4
      const vp9 = ['-c:v', 'libvpx-vp9', '-row-mt', '1', '-deadline', 'good', '-cpu-used', '2', '-tile-columns', '2', '-g', String(frames), '-pix_fmt', 'yuv420p', ...COLOUR, '-an']
      ffmpeg(['-i', master, ...scale, ...vp9, '-crf', '32', '-b:v', '0', webm])
      // (a busy picture, grain or fine detail moving, can make that many times larger, and a quality held under a
      // rate is not held under it. Then it is made again in two passes at a rate, as the MP4 always is held to one)
      // (about 8.4 MB for 24 seconds at 1080, and half that at 720: a shorter clip is held to its share)
      const cap = ((tall === 1080 ? 0.7 : 0.35) * TOO_BIG * take) / 24
      if (sizeOf(webm) > cap) {
        console.log(`  ${id}-${tall}.webm came out at ${mb(sizeOf(webm))}: made again at a rate`)
        const [rate, most] = tall === 1080 ? ['2.6M', '3.2M'] : ['1.3M', '1.6M']
        const passes = ['-b:v', rate, '-maxrate', most, '-bufsize', most.replace(/[\d.]+/, (n) => String(Number(n) * 2)), '-passlogfile', join(work, `vp9-${tall}`)]
        ffmpeg(['-i', master, ...scale, ...vp9, ...passes, '-pass', '1', '-f', 'null', '-'])
        ffmpeg(['-i', master, ...scale, ...vp9, ...passes, '-pass', '2', webm])
      }
    }
    // The poster: the first frame, exactly as the video begins, so that one gives way to the other unseen
    const still = join(work, 'still.png')
    const wide = Math.min(1920, probe(master).streams?.[0]?.width || 1920)
    ffmpeg(['-i', master, '-frames:v', '1', '-vf', `scale=${wide}:-2:flags=lanczos`, still])
    const jpg = join(out, `${id}.jpg`)
    if (magick) execFileSync(magick, [still, '-strip', '-interlace', 'Plane', '-sampling-factor', '4:2:0', '-quality', '82', jpg])
    else ffmpeg(['-i', still, '-q:v', '3', jpg])
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
  for (const name of FILES(id)) {
    const size = sizeOf(join(out, name))
    console.log(`  ${name.padEnd(48)} ${mb(size).padStart(8)}${/-1080\./.test(name) && size > TOO_BIG ? '   OVER 12 MB: too big to come quickly' : ''}`)
  }
}

// ---- Each clip in the folder
const clips = readdirSync(from, { withFileTypes: true })
  .filter((entry) => entry.isFile() && VIDEO.has(extname(entry.name).toLowerCase()) && !entry.name.startsWith('.'))
  .map((entry) => entry.name)
  .sort()
if (!clips.length) console.log(`No videos in ${from}.`)
const taken = new Set()
let failed = 0
for (const name of clips) {
  const file = join(from, name)
  let id = slug(name)
  for (let n = 2; taken.has(id); n++) id = `${slug(name)}-${n}`
  taken.add(id)
  const made = statSync(file).mtimeMs
  if (!force && FILES(id).every((f) => existsSync(join(out, f)) && statSync(join(out, f)).mtimeMs > made)) {
    console.log(`${name} -> ${id}: already made (--force to make it again)`)
    continue
  }
  try {
    make(file, id)
  } catch (error) {
    failed++
    console.error(`${name}: ${error.message}`)
  }
}

// ---- The manifest, from what is in the folder of skies now
/** A picture's average colour, and a copy 24 across as a data: address: shown at once, blurred, before anything is fetched. */
function looks(jpg) {
  const rgb = execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', jpg, '-vf', 'scale=1:1:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'])
  const ink = '#' + [...rgb.subarray(0, 3)].map((n) => n.toString(16).padStart(2, '0')).join('')
  const tiny = execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', jpg, '-vf', 'scale=24:-2:flags=area', '-q:v', '4', '-flags', '+bitexact', '-fflags', '+bitexact', '-f', 'mjpeg', '-'])
  return { ink, tiny: `data:image/jpeg;base64,${tiny.toString('base64')}` }
}

if (manifest) {
  const skies = readdirSync(out)
    .filter((name) => name.endsWith('-1080.mp4'))
    .map((name) => name.slice(0, -'-1080.mp4'.length))
    .filter((id) => FILES(id).every((f) => existsSync(join(out, f))))
    .sort()
    .map((id) => {
      const info = probe(join(out, `${id}-1080.mp4`))
      const length = Number(info.format?.duration) || Number(info.streams?.[0]?.duration) || seconds
      return { id, seconds: Math.round(length * 100) / 100, ...looks(join(out, `${id}.jpg`)) }
    })
  // (only the list is written: the rest of the file is as it was. No entry holds a "]", so the list ends at the first)
  const old = readFileSync(MANIFEST, 'utf8')
  const LIST = /const MADE: Sky\[\] = \[[^\]]*\]/
  if (!LIST.test(old)) throw new Error(`${MANIFEST} is not as this tool writes it: it has no "const MADE: Sky[] = [...]"`)
  const lines = skies.map((s) => `  sky('${s.id}', ${s.seconds}, '${s.ink}', '${s.tiny}'),`)
  writeFileSync(MANIFEST, old.replace(LIST, () => `const MADE: Sky[] = [${lines.length ? `\n${lines.join('\n')}\n` : ''}]`))
  console.log(`\nsrc/data/lock-skies.ts: ${skies.length} ${skies.length === 1 ? 'sky' : 'skies'}${skies.length ? ` (${skies.map((s) => s.id).join(', ')})` : ''}`)
}
if (failed) process.exit(1)
