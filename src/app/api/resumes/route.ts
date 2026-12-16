import { listResumes } from "@/lib/cv/resumes";
import { userRoute } from "@/lib/http";

export const GET = userRoute({}, async ({ user }) => {
  const rows = await listResumes(user.id);
  return {
    resumes: rows.map(({ id, fileName, sizeBytes, parseStatus, parseError, parsedBy, isActive, createdAt }) => ({
      id, fileName, sizeBytes, parseStatus, parseError, parsedBy, isActive, createdAt,
    })),
  };
});
