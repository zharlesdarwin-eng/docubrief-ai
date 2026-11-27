import { embed, embedMany } from "ai";
import { openai } from "@ai-sdk/openai";
import { google } from "@ai-sdk/google";

export const EMBEDDING_DIMENSIONS = 1536;
const EMBEDDING_BATCH_SIZE = 50;

function getEmbeddingModel() {
  const provider = process.env.AI_PROVIDER ?? "openai";

  if (provider === "google") {
    if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
      throw new Error("GOOGLE_GENERATIVE_AI_API_KEY ontbreekt op de server.");
    }
    return google.textEmbeddingModel("gemini-embedding-001", {
      outputDimensionality: EMBEDDING_DIMENSIONS,
    });
  }

  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY ontbreekt op de server.");
  }
  return openai.embedding("text-embedding-3-small");
}

function assertEmbeddingDimension(vector: number[]): void {
  if (vector.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(
      `Ongeldige embedding-dimensie: verwacht ${EMBEDDING_DIMENSIONS}, ontvangen ${vector.length}.`
    );
  }
}

export async function generateEmbedding(value: string): Promise<number[]> {
  const { embedding } = await embed({
    model: getEmbeddingModel(),
    value,
  });
  assertEmbeddingDimension(embedding);
  return embedding;
}

export async function generateEmbeddings(values: string[]): Promise<number[][]> {
  if (values.length === 0) {
    return [];
  }

  const model = getEmbeddingModel();
  const allEmbeddings: number[][] = [];

  for (let i = 0; i < values.length; i += EMBEDDING_BATCH_SIZE) {
    const batch = values.slice(i, i + EMBEDDING_BATCH_SIZE);
    const { embeddings } = await embedMany({
      model,
      values: batch,
    });

    for (const vector of embeddings) {
      assertEmbeddingDimension(vector);
      allEmbeddings.push(vector);
    }
  }

  return allEmbeddings;
}
