// Keep middleware and rendered content on the same published redirect graph.
export const redirectQuery = `[
  ...*[
    _type == "post" && site == $contentSite
    && "Legal Documents" in categories[]->title
    && author->name == "Dholera Times" && defined(slug.current)
    && slug.current != "" && slug.current != "#"
    && !(_id in path("drafts.**")) && !(_id in path("versions.**"))
  ]{
    "source": "/dholera-updates/blogs/" + slug.current,
    "destination": "/legal-document/" + slug.current,
    "statusCode": 308
  },
  ...*[_type == "redirect" && site == $site
    && !(_id in path("drafts.**")) && !(_id in path("versions.**"))
  ]{ source, destination, permanent }
]`;
