import { useResolveUrl } from '../site.ts';

interface Props {
  text?: string;
  links?: Array<{ title: string; url: string }>;
}

export function FooterLinks({ text, links = [] }: Props) {
  const resolve = useResolveUrl();
  return (
    <div className="spse-footer">
      <span>{text}</span>
      <nav aria-label="Footer">
        {links.map((link) => (
          <a key={link.title + link.url} href={resolve(link.url)}>{link.title}</a>
        ))}
      </nav>
    </div>
  );
}
