# Image handling rules for vision (Gemini) — enforced before sending to the model
- Accepted MIME types: image/jpeg, image/png, image/webp only. Transcode others first.
- For animated images (GIF/APNG/animated WEBP), extract frame 1 only.
- Resize before encoding (we downscale to <=1400px and re-encode JPEG q85) to avoid multi-MB base64.
- Never send blank or solid-colour images.
- Images are sent as base64 via ImageContent (works on Gemini). PDFs are not sent as images.
