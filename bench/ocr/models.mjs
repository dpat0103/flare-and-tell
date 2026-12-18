// Downloads the official PaddleOCR ONNX model archives published by PaddlePaddle.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'

const base = 'https://paddle-model-ecology.bj.bcebos.com/paddlex/official_inference_model/paddle3.0.0'
const models = ['PP-OCRv5_mobile_det', 'PP-OCRv5_mobile_rec', 'PP-OCRv6_tiny_det', 'PP-OCRv6_tiny_rec', 'PP-OCRv6_small_det', 'PP-OCRv6_small_rec']
mkdirSync('public/models', { recursive: true })
for (const model of models) {
  const file = `public/models/${model}.tar`
  if (existsSync(file)) continue
  const response = await fetch(`${base}/${model}_onnx_infer.tar`)
  if (!response.ok) throw new Error(`${model}: HTTP ${response.status}`)
  writeFileSync(file, Buffer.from(await response.arrayBuffer()))
  console.log(`saved ${file}`)
}
