import Link from "next/link";
import styles from "./Breadcrumbs.module.css";

interface Props {
  label: string;
  items: readonly { name: string; path: string }[];
}

export function Breadcrumbs({ label, items }: Props) {
  return <nav aria-label={label} className={styles.nav}>
    <ol className={styles.list}>{items.map((item, index) => <li key={item.path} className={styles.item}>
      {index > 0 && <span aria-hidden="true" className={styles.separator}>/</span>}
      {index === items.length - 1
        ? <span aria-current="page">{item.name}</span>
        : <Link href={item.path}>{item.name}</Link>}
    </li>)}</ol>
  </nav>;
}
