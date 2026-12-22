const unpublished = id => typeof id === "string" && /^(?:drafts|versions)\./.test(id);
const document = value => value && typeof value === "object" && !Array.isArray(value);

// Ignore only events that cannot affect these published queries. Incomplete
// legacy/custom projections still invalidate, including deletes and site moves.
export function ignoredSanityEvent({ body, headers, projectId, dataset }) {
  const eventProject = headers.get("sanity-project-id");
  const eventDataset = headers.get("sanity-dataset");
  if (projectId && eventProject && projectId !== eventProject) return "another-project";
  if (dataset && eventDataset && dataset !== eventDataset) return "another-dataset";
  if (unpublished(headers.get("sanity-document-id"))) return "unpublished-document";

  const envelope = document(body) && Object.hasOwn(body, "before") && Object.hasOwn(body, "after");
  const documents = envelope
    ? [body.before, body.after].filter(document)
    : document(body) ? [body] : [];
  if (!documents.length) return null;
  if (documents.every(doc => unpublished(doc._id))) return "unpublished-document";
  // Contact submissions have no published content dependency in this app.
  if (documents.every(doc => doc._type === "contact")) return "contact-submission";
  if (envelope && documents.every(doc => ["post", "redirect"].includes(doc._type)
      && typeof doc.site === "string" && doc.site.length && doc.site !== "dholera-times")) {
    return "another-site";
  }
  return null;
}
