import { useResolveUrl } from '../site.ts';

interface MenuItem {
  title: string;
  url?: string;
  children?: MenuItem[];
}

export function SideMenu({ title, items = [] }: { title?: string; items?: MenuItem[] }) {
  return (
    <nav className="spse-sidemenu" aria-label={title ?? 'Site menu'}>
      {title && <h2>{title}</h2>}
      <MenuList items={items} />
    </nav>
  );
}

function MenuList({ items }: { items: MenuItem[] }) {
  const resolve = useResolveUrl();
  return (
    <ul>
      {items.map((item) => (
        <li key={item.title + (item.url ?? '')}>
          {item.children?.length ? (
            <details open>
              <summary>{item.title}</summary>
              <MenuList items={item.children} />
            </details>
          ) : (
            <a href={resolve(item.url ?? '#')}>{item.title}</a>
          )}
        </li>
      ))}
    </ul>
  );
}
