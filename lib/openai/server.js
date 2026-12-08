import "server-only";

const OPENAI_MODEL = "gpt-5-nano";

function getApiKey() {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    const error = new Error("OPENAI_API_KEY is not configured on the server.");
    error.code = "OPENAI_NOT_CONFIGURED";
    throw error;
  }

  return apiKey;
}

export async function createOpenAIResponse({ input }) {
  const apiKey = getApiKey();

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model: OPENAI_MODEL, input }),
  });

  if (!response.ok) {
    const error = new Error("OpenAI request failed.");
    error.code = "OPENAI_REQUEST_FAILED";
    error.status = response.status;
    throw error;
  }

  const data = await response.json();
  const outputText = Array.isArray(data.output)
    ? data.output
        .flatMap((item) => (Array.isArray(item.content) ? item.content : []))
        .filter((part) => part.type === "output_text" && typeof part.text === "string")
        .map((part) => part.text)
        .join("")
    : "";

  return {
    ...data,
    output_text: data.output_text ?? outputText,
  };
}

export async function createOpenAISpeech({ input, voice, speed = 1 }) {
  const apiKey = getApiKey();
  const response = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini-tts",
      input,
      voice,
      speed,
      response_format: "mp3",
    }),
  });

  if (!response.ok) {
    const error = new Error("OpenAI speech request failed.");
    error.code = "OPENAI_REQUEST_FAILED";
    error.status = response.status;
    throw error;
  }

  return response.arrayBuffer();
}
