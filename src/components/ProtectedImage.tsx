import { useEffect, useState } from "react";
import { API_URL } from "../lib/api";

type ProtectedImageProps = {
  path: string | null;
  token: string;
  alt: string;
  className?: string;
  onUnauthorized: () => void;
};

export function ProtectedImage({ path, token, alt, className, onUnauthorized }: ProtectedImageProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let revoked = false;
    let nextUrl: string | null = null;

    async function loadImage() {
      if (!path) {
        setObjectUrl(null);
        return;
      }

      setError(null);
      const cleanPath = path.replace(/^\/+/, "");
      const response = await fetch(`${API_URL}/api/files/${cleanPath}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.status === 401) {
        onUnauthorized();
        return;
      }

      if (!response.ok) {
        throw new Error(`Could not load image (${response.status})`);
      }

      const blob = await response.blob();
      nextUrl = URL.createObjectURL(blob);
      if (!revoked) {
        setObjectUrl(nextUrl);
      }
    }

    loadImage().catch((err) => {
      setObjectUrl(null);
      setError(err instanceof Error ? err.message : "Could not load image");
    });

    return () => {
      revoked = true;
      if (nextUrl) {
        URL.revokeObjectURL(nextUrl);
      }
    };
  }, [path, token, onUnauthorized]);

  if (!path) {
    return <div className="image-empty">No image</div>;
  }

  if (error) {
    return <div className="image-empty">{error}</div>;
  }

  if (!objectUrl) {
    return <div className="image-empty">Loading image...</div>;
  }

  return <img className={className} src={objectUrl} alt={alt} />;
}
