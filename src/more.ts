import { readFile, writeFile } from "fs/promises";
import { exit } from "process";


async function check(urls: string[]) {
    const image = "https://cos.elysia.rip/1.png"
    const fin: { name: string, status: number, length: string }[] = []
    const t = Date.now()
    const meta = await fetch(image)
    console.log(meta.headers.get("Content-Length"))
    for (const i of urls) {
        if (!["www.cloudimg.io", "*.cloudimg.io", "cloudimg.io"].includes(i)) {
            try {
                const r = await fetch(`https://${i}/v7/${image}?t=${t}`, {
                    "headers": {
                        "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
                        "accept-language": "zh-CN,zh;q=0.9,en-US;q=0.8,en;q=0.7,en-GB;q=0.6",
                        "user-agent": "\"Microsoft Edge\";v=\"119\", \"Chromium\";v=\"119\", \"Not?A_Brand\";v=\"24\"",
                        "Accept-Encoding": "gzip, deflate, br",
                        "referer": "https://exhentai.org"
                    },
                });
                if (r.status >= 200 && r.status <= 299 && ["cached_original", "downloaded"].includes(r.headers.get("x-resource-status") ?? "")) {
                    fin.push({ name: i, status: r.status, length: r.headers.get("content-length") as string })
                }
                console.log("INFO", i, r.status, r.headers.get("content-length"), r.headers.get("x-resource-status"))
            } catch (e) {
                console.log("ERROR", i)
            }

        }
    }
    return fin
}



readFile("./oneforall.txt", "utf-8").then(async (data) => {
    const urls = data.split("\n").map(i => i.trim())
    const results = await check(urls);
    console.log("RESULTS", results);
    await writeFile("./img.json", JSON.stringify(results, null, 2));
    exit()
})