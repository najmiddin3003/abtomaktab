/** Server va klient komponentlarida ishlatiladigan simulyator konstantalari */
export type CameraMode = "first" | "third" | "top" | "free" | "mirrorLeft" | "mirrorRight" | "rear";
export type Quality = "low" | "medium" | "high" | "ultra";

export const CAMERA_LABELS: Record<CameraMode, string> = {
  first: "Haydovchi o'rni",
  third: "Orqadan",
  top: "Yuqoridan",
  free: "Erkin kamera",
  mirrorLeft: "Chap oyna",
  mirrorRight: "O'ng oyna",
  rear: "Salon oynasi",
};

