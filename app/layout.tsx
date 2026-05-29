import "./globals.css";

export const metadata = {
  title: "Grab the Frame — Video Downloader",
  description: "Paste any URL, download in every format.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
