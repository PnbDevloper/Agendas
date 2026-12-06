import { InviteAcceptance } from "./invite-acceptance";

type InvitePageProps = { searchParams: Promise<{ token?: string }> };

export default async function InvitePage({ searchParams }: InvitePageProps) {
  const { token } = await searchParams;
  return <InviteAcceptance token={token ?? ""} />;
}
