import { urlFor } from "@/sanity/lib/image";
import { resolveBlogDates } from "@/lib/blogDates";
import { getBlogSeo } from "./blogMetadata";

// Latest Update Schema Markup Component
const SchemaMarkup = ({
  post,
  relatedBlog = [],
  sectionPath = "/dholera-updates/blogs",
  sectionTitle,
  relatedPath = "/dholera-updates/blogs",
}) => {
  if (!post) return null;

  const { description } = getBlogSeo(post);

  // Helper function to extract plain text from Portable Text
  const extractPlainText = (portableText) => {
    if (!portableText || !Array.isArray(portableText)) return '';
    
    return portableText
      .map(block => {
        if (block._type === 'block' && block.children) {
          return block.children
            .map(child => child.text || '')
            .join('');
        }
        return '';
      })
      .join(' ')
      .trim()
      .substring(0, 160); // Limit for meta description
  };


  // Helper function to extract all images from portable text
  const extractImages = (portableText) => {
    if (!portableText || !Array.isArray(portableText)) return [];
    
    const images = [];
    
    const traverse = (blocks) => {
      blocks.forEach(block => {
        if (block._type === 'image' && block.asset) {
          images.push(urlFor(block).width(1200).height(630).url());
        }
        // Handle nested blocks if any
        if (block.children && Array.isArray(block.children)) {
          traverse(block.children);
        }
      });
    };
    
    traverse(portableText);
    return images;
  };

  const baseUrl = sectionTitle ? "https://www.dholeratimes.com" : "https://dholeratimes.com";
  const collectionUrl = `${baseUrl}${sectionPath}`;
  const postUrl = `${collectionUrl}/${post.slug.current}`;
  const {
    originalPublicationDate: publishedDate,
    modificationDate: modifiedDate,
  } = resolveBlogDates(post);
  
  // Main Latest Update post schema
  const blogSchema = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "headline": post.title,
    "description": description,
    "url": postUrl,
    "datePublished": publishedDate,
    "dateModified": modifiedDate,
    "author": {
      "@type": "Organization", // Change to "Person" if you want individual author
      "name": "Dholera Times", // Replace with your organization/author name
      "url": baseUrl,
      "logo": {
        "@type": "ImageObject",
        "url": `${baseUrl}/logo.png`, // Replace with your logo URL
        "width": 300,
        "height": 100
      }
    },
    "publisher": {
      "@type": "Organization",
      "name": "Dholera Times", // Replace with your organization name
      "url": baseUrl,
      "logo": {
        "@type": "ImageObject",
        "url": `${baseUrl}/logo.png`, // Replace with your logo URL
        "width": 300,
        "height": 100
      }
    },
    "mainEntityOfPage": {
      "@type": "WebPage",
      "@id": postUrl
    },
    "articleSection": sectionTitle || (post.categories?.length > 0 ? post.categories[0].title : "Latest Update"),
    "articleBody": extractPlainText(post.body),
    "inLanguage": "en-US", // Adjust based on your content language
    "isAccessibleForFree": true,
    "isPartOf": {
      "@type": sectionTitle ? "CollectionPage" : "Latest Update",
      "name": sectionTitle || "Dholera Times Latest Update",
      "url": collectionUrl
    }
  };

  // Add main image if available
  if (post.mainImage) {
    const mainImageUrl = urlFor(post.mainImage).width(1200).height(630).url();
    blogSchema.image = {
      "@type": "ImageObject",
      "url": mainImageUrl,
      "width": 1200,
      "height": 630,
      "caption": post.mainImage.alt || post.title
    };
  }

  // Add categories/keywords
  if (post.categories && post.categories.length > 0) {
    blogSchema.about = post.categories.map(category => ({
      "@type": "Thing",
      "name": category.title
    }));
  }

  // Add tags as keywords
  if (post.tags && post.tags.length > 0) {
    blogSchema.keywords = post.tags.join(", ");
  }

  // Add content images
  const contentImages = extractImages(post.body);
  if (contentImages.length > 0) {
    blogSchema.associatedMedia = contentImages.map(imageUrl => ({
      "@type": "ImageObject",
      "url": imageUrl,
      "width": 1200,
      "height": 630
    }));
  }

  // Organization schema (for your company/website)
  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "name": "Dholera Times",
    "url": baseUrl,
    "logo": {
      "@type": "ImageObject",
      "url": `${baseUrl}/logo.png`, // Replace with your actual logo URL
      "width": 300,
      "height": 100
    },
    "sameAs": [
      // Add your social media URLs
      "https://www.facebook.com/profile.php?id=61572970112485",
      "https://x.com/dholeratimes"
    ],
    "contactPoint": {
      "@type": "ContactPoint",
      "telephone": "+91-9958993549",
      "contactType": "customer service",
      "availableLanguage": ["English", "Hindi"]
    }
  };

  // Website/Latest Update schema
  const websiteSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "name": sectionTitle || "Dholera Times Latest Update",
    "url": collectionUrl,
    "publisher": {
      "@type": "Organization",
      "name": "Dholera Times",
      "url": baseUrl
    },
    "potentialAction": {
      "@type": "SearchAction",
      "target": {
        "@type": "EntryPoint",
        "urlTemplate": `${baseUrl}/search?q={search_term_string}`
      },
      "query-input": "required name=search_term_string"
    }
  };

  // Breadcrumb schema
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": "Home",
        "item": baseUrl
      },
      {
        "@type": "ListItem",
        "position": 2,
        "name": sectionTitle || "Latest Updates",
        "item": collectionUrl
      },
      {
        "@type": "ListItem",
        "position": 3,
        "name": post.title,
        "item": postUrl
      }
    ]
  };

  // FAQ Schema (if you have FAQ content in your Latest Update)
  const faqSchema = post.faqs ? {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": post.faqs.map(faq => ({
      "@type": "Question",
      "name": faq.question,
      "acceptedAnswer": {
        "@type": "Answer",
        "text": faq.answer
      }
    }))
  } : null;

  // Collection of all schemas
  const allSchemas = [
    blogSchema,
    organizationSchema,
    websiteSchema,
    breadcrumbSchema
  ];

  // Add FAQ schema if available
  if (faqSchema) {
    allSchemas.push(faqSchema);
  }

  // If there are related Latest Updates, add ItemList schema
  if (relatedBlog && relatedBlog.length > 0) {
    const relatedBlogSchema = {
      "@context": "https://schema.org",
      "@type": "Blogs",
      "name": "Blog Posting",
      "itemListElement": relatedBlog.map((post, index) => ({
        "@type": "Blogs",
        "position": index + 1,
        "item": {
          "@type": "BlogPosting",
          "headline": post.title,
          "url": `${baseUrl}${relatedPath}/${post.slug.current}`,
          "description": post.description,
          "image": post.mainImage ? urlFor(post.mainImage).width(400).height(250).url() : undefined,
          "datePublished": post.createdAt
        }
      }))
    };
    allSchemas.push(relatedBlogSchema);
  }

  return (
    <>
      {/* Main structured data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(allSchemas, null, 2)
        }}
      />
      
    </>
  );
};

export default SchemaMarkup;
