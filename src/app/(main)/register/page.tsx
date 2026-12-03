import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";

export const metadata = { title: "Ro'yxatdan o'tish" };

export default function RegisterPage() {
  return (
    <Suspense>
      <AuthForm mode="register" />
    </Suspense>
  );
}
