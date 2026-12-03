import { Link as RouterLink, type LinkProps } from "react-router-dom";

export default function Link({ href, scroll, ...props }: Omit<LinkProps, "to"> & { href: string; scroll?: boolean }) {
  return <RouterLink to={href} preventScrollReset={scroll === false} {...props} />;
}
