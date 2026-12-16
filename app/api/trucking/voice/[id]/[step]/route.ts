import { legRequest } from "../../../../../../lib/trucking/telephone";
export const maxDuration = 30;
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string; step: string }> },
) {
  const { id, step } = await params;
  return legRequest(req, id, step);
}
