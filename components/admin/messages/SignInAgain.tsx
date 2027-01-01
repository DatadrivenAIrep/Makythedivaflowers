import { useTranslations } from "next-intl";

/** In another tab, so what is typed here stays. */
export default function SignInAgain({ locale }: { locale: string }) {
  const t = useTranslations("admin_messages");
  return (
    <a href={`/${locale}/admin/login`} target="_blank" className="inline-flex min-h-11 items-center font-bold underline underline-offset-2">
      {t("sign_in")}
    </a>
  );
}
