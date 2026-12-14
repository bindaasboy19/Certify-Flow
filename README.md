# Certify — AI Certificate Placement & Bulk Nodemailer (MERN)

Upload a certificate template, let **Gemini Vision** (`gemini-4-hydrogen`) locate the recipient name space, preview and fine-tune typography with **auto-adjusting font sizes** on a live demo certificate, import recipient names & emails from a spreadsheet or Google Sheet, and send personalized PDF/PNG certificates via **Nodemailer**.

## Features
- **AI Certificate Analysis**: Detects normalized `[ymin, xmin, ymax, xmax]` bounds, text alignment, contrast color, and harmonious font category via `@google/genai` (`gemini-4-hydrogen`). Includes an interactive drag/resize box in React so you can tweak placement anytime.
- **Pixel-Identical Demo Studio**: Shares `shared/fitText.js` and local `.ttf` fonts between React `<canvas>` and Node `@napi-rs/canvas` so demo preview sizing matches emailed PDFs/PNGs 1:1.
- **Dynamic Font Auto-Fitting**: Automatically shrinks or scales font size via binary search so short names and long names fit cleanly inside the designated space.
- **Font Picker + Custom Upload**: Includes 9 bundled certificate fonts (Calligraphy/Script, Formal Serif, Modern Sans) plus `.ttf`/`.otf`/`.woff` upload.
- **Google Sheet / Excel / CSV Import**: Upload `.xlsx`/`.xls`/`.csv` or paste a link-shared Google Sheets URL, map columns, catch invalid/duplicate emails, and preview the longest name before sending.
- **Background Nodemailer Queue**: MongoDB-backed throttled worker sends personalized PDF/PNG certificates without HTTP timeouts, tracks per-row delivery status, and supports **Retry Failed**. Includes automatic Ethereal test inbox previews when `SMTP_HOST` is blank.

## Setup & Running Locally

1. **Ensure MongoDB is running**:
   ```bash
   brew services start mongodb-community
   ```
2. **Configure `backend/.env`** (copy values from `backend/.env.example`):
   - `MONGODB_URI=mongodb://127.0.0.1:27017/certify`
   - `GEMINI_API_KEY=...` (optional for heuristic fallback, required for AI placement)
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` (e.g., Gmail App Password — or leave `SMTP_HOST` blank to test safely with Ethereal preview links)
3. **Start Backend & Frontend** (in two terminals):
   ```bash
   npm run dev:backend
   npm run dev:frontend
   ```
4. Open `http://localhost:5173`.
# Certify-Flow
# Certify-Flow
# Certify-Flow
# Certify-Flow
# Certify-Flow
# Certify-Flow
# Certify-Flow
# Certify-Flow
# Certify-Flow
# Certify-Flow
# Certify-Flow
