// Gera public/imagem-compartilhar.png a partir de scripts/imagem-compartilhar.html.
// Uso: node scripts/gerar-imagem-compartilhar.mjs (precisa do Playwright com Chromium).
import { chromium } from "playwright";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const navegador = await chromium.launch();
const pagina = await navegador.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await pagina.goto(pathToFileURL(join(raiz, "scripts/imagem-compartilhar.html")).href);
await pagina.evaluate(() => document.fonts.ready);
await pagina.screenshot({ path: join(raiz, "public/imagem-compartilhar.png") });
await navegador.close();
