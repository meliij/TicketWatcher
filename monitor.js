import puppeteer from "puppeteer";
import TelegramBot from "node-telegram-bot-api";
import dotenv from "dotenv";

dotenv.config();

// TELEGRAM (com polling ativado)
const bot = new TelegramBot(process.env.BOT_TOKEN, { polling: true });

// LISTA DE EVENTOS
const URLS = [
  {
    url: "URL AQUI",
    name: "Concerto x"
  },
  {
    url: "URL AQUI",
    name: "Concerto x"
  },
  {
    url: "URL AQUI",
    name: "Concerto x"
  }
];

// CONTROLE DE STATUS
let lastStatus = {};

let browser;

// INICIA O NAVEGADOR
async function initBrowser() {
  browser = await puppeteer.launch({
    headless: "new",
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu"
    ]
  });
}

// VERIFICA INGRESSOS
async function checkTickets(event) {
  let page;

  try {
    page = await browser.newPage();

    // simula navegador real
    await page.setUserAgent(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
      "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    );

    console.log(`🔎 Verificando: ${event.name}`);

    await page.goto(event.url, {
      waitUntil: "domcontentloaded",
      timeout: 60000
    });

    // espera um pouco pra JS carregar
    await page.waitForTimeout(4000);

    // espera botões aparecerem
    await page.waitForSelector("button", { timeout: 10000 });

    const result = await page.evaluate(() => {
      const texto = document.body.innerText.toLowerCase();

      const botoes = Array.from(document.querySelectorAll("button"));

      const tudoEsgotado =
        texto.includes("todos os ingressos estão esgotados");

      const botaoAtivo = botoes.some(btn => {
        const t = btn.innerText.toLowerCase();

        return (
          (t.includes("comprar") || t.includes("ingressos")) &&
          !btn.disabled
        );
      });

      return {
        disponivel: !tudoEsgotado && botaoAtivo
      };
    });

    const available = result.disponivel;

    if (lastStatus[event.url] !== available) {
      lastStatus[event.url] = available;

      if (available) {
        console.log(`✅ DISPONÍVEL: ${event.name}`);

        await bot.sendMessage(
          process.env.CHAT_ID,
          `🚨 INGRESSOS DISPONÍVEIS!\n${event.name}\n${event.url}`
        );
      } else {
        console.log(`❌ ESGOTADO: ${event.name}`);
      }
    } else {
      console.log(`🔄 Sem mudança: ${event.name}`);
    }

  } catch (err) {
    console.log(`⚠️ Erro em ${event.name}:`, err.message);
  } finally {
    if (page) await page.close();
  }
}

// LOOP PRINCIPAL
async function monitor() {
  console.log("🚀 Monitorando ingressos...\n");

  for (const event of URLS) {
    await checkTickets(event);
  }
}

// INICIALIZAÇÃO
(async () => {
  await initBrowser();

  // roda a cada 60s
  setInterval(async () => {
    try {
      await monitor();
    } catch (e) {
      console.log("Erro geral:", e.message);
    }
  }, 60000);

  // roda na inicialização
  monitor();
})();