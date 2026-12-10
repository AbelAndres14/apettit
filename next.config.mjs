import nextPwa from "next-pwa";

process.env.TZ ||= "America/Mexico_City";

const withPWA = nextPwa({
  dest: "public",
  disable: process.env.NODE_ENV === "development"
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  devIndicators: false
};

export default withPWA(nextConfig);
