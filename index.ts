import cors from "cors";
import express from "express";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { clerkMiddleware, getAuth } from "@clerk/express";
import { publishableKeyFromHost } from "@clerk/shared/keys";
import { Client } from "@replit/object-storage";
import multer from "multer";
import {
  CLERK_PROXY_PATH,
  clerkProxyMiddleware,
  getClerkProxyHost,
} from "./middlewares/clerkProxyMiddleware";

const app = express();
const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectDirectory = path.resolve(currentDirectory, "..");
const isProduction = process.env.NODE_ENV === "production";
let objectStorage;
const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 10, fieldSize: 4000 },
});
const allowedSpecies = new Set(["Cachorro", "Gato", "Equino", "Ave"]);
const petListings = [
  {
    id: 1,
    nome: "Mel",
    especie: "Cachorro",
    porte: "Médio",
    local: "Bairro Centro",
    desc: "Dócil, vacinada e adora crianças. Procura uma família amorosa.",
    tipo: "disponivel",
    emoji: "🐕",
  },
  {
    id: 2,
    nome: "Simba",
    especie: "Gato",
    porte: "Pequeno",
    local: "Bairro Jardim",
    desc: "Castrado, muito carinhoso e calmo em ambientes internos.",
    tipo: "disponivel",
    emoji: "🐈",
  },
  {
    id: 3,
    nome: "Pipoca",
    especie: "Cachorro",
    porte: "Pequeno",
    local: "Visto por último perto da Praça",
    desc: "Usa coleira verde, porte pequeno, assustado.",
    tipo: "perdido",
    emoji: "🐕‍🦺",
  },
  {
    id: 4,
    nome: "Bob",
    especie: "Cachorro",
    porte: "Grande",
    local: "Bairro Alto",
    desc: "Procurando um lar temporário urgente.",
    tipo: "disponivel",
    emoji: "🦮",
  },
];

app.set("trust proxy", 1);

// Keep the auth proxy before body parsers so it can forward request bodies intact.
app.use(CLERK_PROXY_PATH, clerkProxyMiddleware());

app.use(cors({ credentials: true, origin: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  clerkMiddleware((req) => ({
    publishableKey: publishableKeyFromHost(
      getClerkProxyHost(req) ?? "",
      process.env.CLERK_PUBLISHABLE_KEY,
    ),
  })),
);

function getObjectStorage() {
  if (!objectStorage) objectStorage = new Client();
  return objectStorage;
}

function requireSignedIn(req, res, next) {
  if (!getAuth(req).userId) {
    return res.status(401).json({ error: "Entre na sua conta para continuar." });
  }
  return next();
}

function parsePetImage(req, res, next) {
  imageUpload.single("imagem")(req, res, (error) => {
    if (!error) return next();

    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ error: "A foto deve ter no máximo 5 MB." });
    }
    return res.status(400).json({ error: "Não foi possível ler a foto enviada." });
  });
}

function detectImageFormat(buffer) {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return { extension: "jpg", contentType: "image/jpeg" };
  }

  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  ) {
    return { extension: "png", contentType: "image/png" };
  }

  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return { extension: "webp", contentType: "image/webp" };
  }

  return null;
}

function petEmoji(especie) {
  if (especie === "Cachorro") return "🐕";
  if (especie === "Gato") return "🐈";
  if (especie === "Equino") return "🐎";
  if (especie === "Ave") return "🐦";
  return "🐾";
}

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/pets", requireSignedIn, (_req, res) => {
  return res.json(petListings);
});

app.post("/api/pets", requireSignedIn, parsePetImage, async (req, res) => {
  const nomeDigitado = typeof req.body.nome === "string" ? req.body.nome.trim() : "";
  const especie = typeof req.body.especie === "string" ? req.body.especie : "";
  const local = typeof req.body.local === "string" ? req.body.local.trim() : "";
  const desc =
    typeof req.body.descricao === "string" ? req.body.descricao.trim() : "";
  const tipo = typeof req.body.tipo === "string" ? req.body.tipo : "";

  if (!allowedSpecies.has(especie)) {
    return res.status(400).json({ error: "Selecione uma espécie válida." });
  }
  if (!["disponivel", "encontrado"].includes(tipo)) {
    return res.status(400).json({ error: "Tipo de anúncio inválido." });
  }
  if ((tipo === "disponivel" && !nomeDigitado) || !local || !desc) {
    return res.status(400).json({
      error: "Preencha o nome do animal, a localização e a descrição.",
    });
  }
  if (
    tipo === "disponivel" &&
    especie === "Ave" &&
    !["on", "true"].includes(String(req.body.origemLegalConfirmada))
  ) {
    return res.status(400).json({
      error: "Confirme que a ave tem origem legal comprovável antes de anunciar.",
    });
  }

  let imageUrl;
  if (req.file) {
    const imageFormat = detectImageFormat(req.file.buffer);
    if (!imageFormat) {
      return res.status(400).json({
        error: "A foto precisa ser um arquivo JPG, PNG ou WebP válido.",
      });
    }

    const filename = `${randomUUID()}.${imageFormat.extension}`;
    const objectName = `pet-images/${filename}`;
    try {
      const result = await getObjectStorage().uploadFromBytes(
        objectName,
        req.file.buffer,
      );
      if (!result.ok) {
        objectStorage = undefined;
        console.error("App Storage não conseguiu salvar uma foto:", result.error);
        return res.status(503).json({
          error:
            "Não foi possível salvar a foto. Verifique se o App Storage está configurado e tente novamente.",
        });
      }
      imageUrl = `/api/images/${filename}`;
    } catch (error) {
      objectStorage = undefined;
      console.error(
        "Falha ao salvar foto no App Storage:",
        error instanceof Error ? error.message : "erro desconhecido",
      );
      return res.status(503).json({
        error:
          "Não foi possível salvar a foto. Verifique se o App Storage está configurado e tente novamente.",
      });
    }
  }

  const newPet = {
    id: Math.max(...petListings.map((pet) => pet.id), 0) + 1,
    nome: nomeDigitado || "Animal encontrado",
    especie,
    porte: "Não informado",
    local,
    desc,
    tipo,
    emoji: petEmoji(especie),
    ...(imageUrl ? { imageUrl } : {}),
    ...(tipo === "disponivel" && especie === "Ave"
      ? { origemLegalConfirmada: true }
      : {}),
  };
  petListings.unshift(newPet);
  return res.status(201).json(newPet);
});

app.get("/api/images/:filename", requireSignedIn, async (req, res) => {
  const filename = req.params.filename;
  if (!/^[a-f0-9-]{36}\.(jpg|png|webp)$/i.test(filename)) {
    return res.status(400).json({ error: "Imagem inválida." });
  }

  try {
    const result = await getObjectStorage().downloadAsBytes(
      `pet-images/${filename}`,
    );
    if (!result.ok) {
      const status = result.error.statusCode === 404 ? 404 : 503;
      return res.status(status).json({
        error: status === 404 ? "Imagem não encontrada." : "Imagem indisponível.",
      });
    }

    const [imageBytes] = result.value;
    const extension = filename.split(".").pop();
    const contentType =
      extension === "jpg"
        ? "image/jpeg"
        : extension === "png"
          ? "image/png"
          : "image/webp";
    res.set({
      "Cache-Control": "private, max-age=86400",
      "Content-Type": contentType,
      "X-Content-Type-Options": "nosniff",
    });
    return res.send(imageBytes);
  } catch {
    objectStorage = undefined;
    return res.status(503).json({ error: "Imagem indisponível." });
  }
});

if (isProduction) {
  const distDirectory = path.join(projectDirectory, "dist");
  app.use(express.static(distDirectory));
  app.use((req, res, next) => {
    if (req.method !== "GET" || req.path.startsWith("/api/")) {
      next();
      return;
    }
    res.sendFile(path.join(distDirectory, "index.html"));
  });
}

const defaultPort = isProduction ? 5000 : 3001;
const port = Number(process.env.PORT || defaultPort);

app.listen(port, "0.0.0.0", () => {
  console.log(`PetMatch API listening on port ${port}`);
});
