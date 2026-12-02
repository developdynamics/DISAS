import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { outputs } from "@/db/schema";
import { auth } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { scoreOutput } from "@/lib/workload-score";

const workstreamSchema = z
  .object({
    domain: z.enum(["pillar", "client", "internal_ops"]),
    portfolioId: z.string().uuid().optional(),
    clientProjectId: z.string().uuid().optional(),
    internalFunctionId: z.string().uuid().optional(),
    name: z.string().min(2),
    ownerConsultantId: z.string().uuid(),
    status: z.enum(["not_started", "in_progress", "completed", "delayed", "cancelled"]).default("not_started"),
    deadline: z.string().optional(),
    recurrence: z.enum(["one_off", "monthly", "quarterly", "ad_hoc"]).default("one_off"),
    complexity: z.enum(["low", "medium", "high"]).default("medium"),
    timeRequirementHours: z.number().int().positive().optional(),
    stakeholderIntensity: z.enum(["low", "medium", "high"]).default("medium"),
    deliveryUrgency: z.enum(["low", "medium", "high"]).default("medium"),
    activityCount: z.number().int().min(0).default(0),
  })
  .superRefine((value, ctx) => {
    const domainLinkCount = [value.portfolioId, value.clientProjectId, value.internalFunctionId].filter(Boolean).length;

    if (domainLinkCount !== 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "A workstream must link to exactly one pillar portfolio, client project, or internal function.",
      });
    }
  });

export async function GET() {
  const session = await auth();
  const role = (session?.user as any)?.role;

  if (!session || !can(role, "outputs:read")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const all = await db.query.outputs.findMany();
  return NextResponse.json(all);
}

export async function POST(req: NextRequest) {
  const session = await auth();
  const role = (session?.user as any)?.role;

  if (!session || !can(role, "outputs:write")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = workstreamSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid workstream", issues: parsed.error.flatten() }, { status: 400 });
  }

  const body = parsed.data;
  const workloadScore = scoreOutput({
    complexity: body.complexity,
    stakeholderIntensity: body.stakeholderIntensity,
    deliveryUrgency: body.deliveryUrgency,
    activityCount: body.activityCount,
  });

  const [created] = await db
    .insert(outputs)
    .values({
      domain: body.domain,
      portfolioId: body.portfolioId,
      clientProjectId: body.clientProjectId,
      internalFunctionId: body.internalFunctionId,
      name: body.name,
      ownerConsultantId: body.ownerConsultantId,
      status: body.status,
      deadline: body.deadline ? new Date(body.deadline) : undefined,
      recurrence: body.recurrence,
      complexity: body.complexity,
      timeRequirementHours: body.timeRequirementHours,
      stakeholderIntensity: body.stakeholderIntensity,
      deliveryUrgency: body.deliveryUrgency,
      workloadScore,
    })
    .returning();

  return NextResponse.json(created, { status: 201 });
}
