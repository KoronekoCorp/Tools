import { JSDOM } from "jsdom"
import { readFile, writeFile } from "fs/promises"

const SOURCE = "https://crt.sh/?q=cloudimg.io"
const CACHE = "rss.html"
const OUTPUT = "img.json"
const IMAGE = "https://cos.elysia.rip/1.png"

/** 基础域名不能当镜像节点 */
const SKIP = ["cloudimg.io", "www.cloudimg.io"]
/** 只有真正回源的响应才算可用 */
const OK_STATUS = ["cached_original", "downloaded"]

const CONCURRENCY = 16
const TIMEOUT = 15_000

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36 Edg/119.0.0.0"

interface Result {
    name: string
    status: number
    length: string | null
}

/** 优先读本地缓存，没有才联网抓取并写回缓存 */
async function loadData() {
    try {
        return await readFile(CACHE, "utf-8")
    } catch {
        const r = await fetch(SOURCE, { headers: { "user-agent": UA } })
        if (!r.ok) throw new Error(`crt.sh 返回 ${r.status}`)
        const data = await r.text()
        await writeFile(CACHE, data)
        return data
    }
}

function analysis(data: string) {
    const doc = new JSDOM(data).window.document
    // 页面里有外层表格嵌套，取 identities 表；表头行 = 拥有 ≥3 个 th 的那一行
    const trs = Array.from((doc.querySelector("table.identities") ?? doc).querySelectorAll("tr"))
    const header = trs.map(r => Array.from(r.children))
        .find(cells => cells.filter(c => c.tagName === "TH").length >= 3) ?? []
    const col = (re: RegExp) => header.findIndex(c => re.test(c.textContent ?? ""))
    // crt.sh 有 6 列 / 7 列两种表头，取不到表头时按“倒数第二列是 Matching Identities”兜底
    const names = col(/matching identities/i)
    const common = col(/common name/i)

    const hosts: string[] = []
    const seen = new Set<string>()
    for (const tr of trs) {
        const td = tr.querySelectorAll("td")
        if (!td.length) continue
        const n = names >= 0 ? names : td.length - 2
        const m = common >= 0 ? common : n - 1
        // Matching Identities 与 Common Name 一并收集（客户自有域名只出现在其中一列）
        const html = [td[n]?.innerHTML, td[m]?.innerHTML].filter(Boolean).join("<br>")
        html.split(/<br\s*\/?>/i).forEach(raw => {
            const host = raw.replace(/<[^>]*>/g, "").replace(/^\*\./, "").trim().toLowerCase()
            if (!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(host) || SKIP.includes(host) || seen.has(host)) return
            seen.add(host)
            hosts.push(host)
        })
    }
    console.log("DOMAINS", hosts.length)
    return hosts.sort()
}

async function probe(host: string, stamp: number): Promise<Result | null> {
    try {
        const r = await fetch(`https://${host}/v7/${IMAGE}?t=${stamp}`, {
            headers: {
                "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,image/apng,*/*;q=0.8",
                "accept-language": "zh-CN,zh;q=0.9,en-US;q=0.8,en;q=0.7",
                "user-agent": UA,
                "referer": "https://exhentai.org",
            },
            signal: AbortSignal.timeout(TIMEOUT),
        })
        const status = r.headers.get("x-resource-status")
        const length = r.headers.get("content-length")
        await r.body?.cancel()
        console.log("INFO", host, r.status, status)
        return r.ok && OK_STATUS.includes(status ?? "") ? { name: host, status: r.status, length } : null
    } catch (e) {
        console.log("ERROR", host, (e as Error).message)
        return null
    }
}

async function check(hosts: string[]) {
    const stamp = Date.now()
    const results: Result[] = []
    for (let i = 0; i < hosts.length; i += CONCURRENCY) {
        const batch = hosts.slice(i, i + CONCURRENCY)
        const rs = await Promise.all(batch.map(host => probe(host, stamp)))
        rs.forEach(r => r && results.push(r))
        console.log("PROGRESS", Math.min(i + CONCURRENCY, hosts.length), "/", hosts.length)
    }
    return results
}

async function main() {
    const hosts = analysis(await loadData())
    const results = await check(hosts)
    await writeFile(OUTPUT, JSON.stringify(results, null, 2))
    console.log("RESULT", results.length, "/", hosts.length)
}

if (require.main === module) {
    main().catch(e => {
        console.error("FAILED", e)
        process.exitCode = 1
    })
}

export { analysis, check }
