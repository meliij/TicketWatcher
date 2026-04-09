import puppeteer from "puppeteer";
import TelegramBot from "node-telegram-bot-api";
import dotenv from "dotenv";

dotenv.config();

const bot = new TelegramBot(process.env.BOT_TOKEN);

const URLS = [
  {
    url: "https://www.ticketmaster.com.br/event/pre-venda-army-membership-bts-world-tour-arirang-31-10",
    name: "BTS dia 31"
  },
  {
    url: "https://www.ticketmaster.com.br/event/pre-venda-army-membership-bts-world-tour-arirang-30-10",
    name: "BTS dia 30"
  },
  {
    url: "https://www.ticketmaster.com.br/event/pre-venda-army-membership-bts-world-tour-arirang-28-10",
    name: "BTS dia 28"
  }
];

let lastStatus = {};

let browser;
let page;

// 🔥 inicia o navegador UMA vez (evita travamento)
async function initBrowser() {
  browser = await puppeteer.launch({
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu"
    ]
  });

  page = await browser.newPage();
}

// 🔎 verifica ingressos
async function checkTickets(event) {
  try {
    await page.goto(event.url, {
      waitUntil: "domcontentloaded",
      timeout: 60000
    });

    // espera conteúdo carregar
    await page.waitForFunction(() => document.body.innerText.length > 0);

    const result = await page.evaluate(() => {
      const texto = document.body.innerText.toLowerCase();

      // 🚫 detecta esgotado geral
      const tudoEsgotado =
        texto.includes("todos os ingressos estão esgotados") ||
        texto.includes("esgotado");

      // 🔘 procura botão real clicável
      const botoes = Array.from(document.querySelectorAll("button"));

      const botaoAtivo = botoes.some(btn => {
        const t = btn.innerText.toLowerCase();

        return (
          (t.includes("comprar") || t.includes("selecionar")) &&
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
        await bot.sendMessage(
          process.env.CHAT_ID,
          `🚨 INGRESSOS DISPONÍVEIS!\n${event.name}\n${event.url}`
        );
      } else {
        console.log(`❌ Esgotado: ${event.name}`);
      }
    } else {
      console.log(`🔄 Sem mudança: ${event.name}`);
    }

  } catch (err) {
    console.log(`⚠️ Erro em ${event.name}:`, err.message);
  }
}

// 🔄 loop principal
async function monitor() {
  console.log("🚀 Monitorando BTS...");

  for (const event of URLS) {
    await checkTickets(event);
  }
}

// 🚀 inicia tudo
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