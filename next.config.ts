import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    '@whiskeysockets/baileys',
    'pino',
    'whatsapp-rust-bridge',
    'qrcode',
  ],
};

export default nextConfig;
