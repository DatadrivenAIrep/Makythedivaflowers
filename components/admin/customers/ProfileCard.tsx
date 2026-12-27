import Card from "@/components/admin/ui/Card";
import Notice from "@/components/admin/ui/Notice";
import SectionTitle from "@/components/admin/ui/SectionTitle";

/** One block of the profile. A save that failed is told here, next to what was being saved. */
export default function ProfileCard({ title, error, children }: { title: string; error?: string | false; children: React.ReactNode }) {
  return (
    <section aria-label={title}>
      <Card>
        <SectionTitle title={title} />
        {error && <div className="mt-3"><Notice>{error}</Notice></div>}
        <div className="mt-3">{children}</div>
      </Card>
    </section>
  );
}
