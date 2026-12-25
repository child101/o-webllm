# O WebLLM

A browser-based WebLLM chat and performance lab. It uses the real `@mlc-ai/web-llm` engine; it is not a simulated model.

## Run it

1. Open [O WebLLM on GitHub](https://github.com/child101/o-webllm).
2. Download `index.html`.
3. Open it in a current Chrome or Edge browser with WebGPU enabled. If your browser blocks JavaScript modules from a local file, run the file from a static HTTPS host such as GitHub Pages.
4. Select a model and click **Load model**. The first download can be large.

No API key is needed. Model downloads are cached by WebLLM in browser storage.

## What is included

- Model selection and WebLLM model loading progress.
- Streaming chat using WebLLM's chat-completions API.
- Quick, Balanced, and Long generation limits; recent-turn context trimming keeps later prompts lighter.
- WebLLM-reported decode tokens/second when available, with an estimate as fallback.
- A benchmark that generates text with the loaded model.
- Response time, output character count, and estimated tokens per second.
- Basic WebGPU and device capability display.

## Performance measurements

The displayed tokens/second figure uses WebLLM-reported decode speed when available, with an approximate word-count estimate as fallback. Chat prompts include concise-assistant instructions and repetition controls to reduce looping. Compare runs on the same device, browser, model, and similar thermal conditions. The first generation may include warm-up overhead. Quick mode limits output length; recent-turn trimming reduces prompt work in long chats.

This initial version is a measurement baseline. It does **not** claim to make the underlying MLC runtime faster yet.

## Optimization direction

WebLLM's expensive model execution is performed by its compiled MLC/TVM runtime and GPU kernels. Meaningful engine speedups need to be investigated at that runtime/kernel layer, not claimed from UI changes alone. Future work should:

1. Establish repeatable baseline measurements for model load, prefill, and decode.
2. Profile the actual WebGPU/MLC execution path.
3. Identify a bottleneck before changing kernels, scheduling, memory movement, or runtime code.
4. Benchmark every change against the same model, prompts, device, and browser.

## License

Original project files are licensed under Apache-2.0. WebLLM is a separate upstream dependency; its own license and notices continue to apply.
