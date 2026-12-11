"use client";

import Link from "next/link";
import { useNavigation } from "@/contexts/navigation-context";
import type { ComponentProps, ReactNode } from "react";

type NavigationLinkProps = Omit<
  ComponentProps<typeof Link>,
  "href" | "children" | "onClick"
> & {
  href: string;
  children: ReactNode;
  onClick?: () => void;
};

export function NavigationLink({
  href,
  children,
  className,
  onClick,
  ...props
}: NavigationLinkProps) {
  const { setIsNavigating } = useNavigation();

  const handleClick = () => {
    setIsNavigating(true);
    onClick?.();
  };

  return (
    <Link
      href={href}
      prefetch={true}
      className={className}
      onClick={handleClick}
      {...props}
    >
      {children}
    </Link>
  );
}

