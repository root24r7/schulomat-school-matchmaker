import { createFileRoute, notFound } from "@tanstack/react-router";
import { localSchoolPageQuery } from "@/lib/schulomat/local-schools.queries";
import { LocalSchoolPage, LocalSchoolNotFound, localSchoolHead } from "@/components/schulomat/LocalSchoolPage";
export const Route = createFileRoute("/schulen/$region/$ort_/$bezirk")({
  staticData: { sitemap: true },
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(localSchoolPageQuery(params));
    if (!data) throw notFound();
    return data;
  },
  head: ({ loaderData }) => localSchoolHead(loaderData),
  component: DistrictSchools,
  notFoundComponent: LocalSchoolNotFound,
});
function DistrictSchools() { return <LocalSchoolPage data={Route.useLoaderData()} />; }
