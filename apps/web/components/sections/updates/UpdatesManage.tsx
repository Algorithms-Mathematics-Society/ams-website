import { Container } from "@/components/ui/Container";
import { UpdatesManageForm } from "@/components/ui/UpdatesManageForm";
import { UPDATES_MANAGE as COPY } from "@/content/updatesManage";
import styles from "@/components/ui/UpdatesForm.module.css";

interface Props { endpoint: string; }
export function UpdatesManage({ endpoint }: Props) {
  return <section className={styles.section} aria-labelledby="manage-heading">
    <Container className={styles.layout}>
      <div><p className={styles.kicker}>{COPY.title}</p><h1 id="manage-heading" className={styles.heading}>{COPY.heading}</h1><p className={styles.intro}>{COPY.intro}</p></div>
      <div className={styles.panel}><UpdatesManageForm endpoint={endpoint} /></div>
    </Container>
  </section>;
}
