import queryPaths from '../query/paths'
import queryContent from '../query/content'
import NotFound from '../components/404'
import PageContent from '../components/PageContent'

function Page({ global, page}) {
  // console.log("global :: ", global)
  // console.log("Page :: ", page)
  // console.log("Query ::", queryContent('about-us'))
  return page ? <PageContent page={page} global={global} /> : <NotFound page={page} />
}

// This function gets called at build time on server-side.
// It may be called again, on a serverless function, if
// revalidation is enabled and a new request comes in
export async function getStaticProps(context) {
  // IMPORTANT: a transient CMS failure (timeout, 5xx, GraphQL error) must NOT
  // become a 404. With ISR, a returned `notFound` is cached by Vercel, so a
  // single bad response used to leave the page 404 until the next deploy.
  // Throwing instead makes Next keep serving the last good version.
  const res = await fetch(process.env.GRAPHQL + queryContent(context.params.slug))
  if (!res.ok) {
    throw new Error(`CMS responded ${res.status} for slug "${context.params.slug}"`)
  }
  const data = await res.json()
  if (data.errors?.length) {
    throw new Error(`GraphQL errors for slug "${context.params.slug}": ${JSON.stringify(data.errors)}`)
  }

  const global = data.data?.acfOptionsGlobalOptions?.global || null;
  const page = data.data?.content?.edges?.[0]?.node || data.data?.product?.edges?.[0]?.node || null;

  // Genuinely missing page: 404, but re-check periodically so a page that is
  // created/published later starts working without a redeploy.
  if (!page) {
    return {
      notFound: true,
      revalidate: 30,
    };
  }

  return {
    props: {
      global,
      page,
    },
    revalidate: 30, // Regenerate every 30 seconds
  };
}


// This function gets called at build time on server-side.
// It may be called again, on a serverless function, if
// the path has not been generated.
export async function getStaticPaths() {
  const res = await fetch(process.env.GRAPHQL + queryPaths())
  const data = await res.json()

  // Get the paths we want to pre-render based on data
  // const paths = data.map((post) => ({
  //   params: { id: post.id },
  // }))
  const paths = data.data.pages.edges.map((item) => ({
    params: { slug: item.node.slug },
  })) 

  // We'll pre-render only these paths at build time.
  // { fallback: blocking } will server-render pages
  // on-demand if the path doesn't exist.
  return { paths, fallback: 'blocking' }
}

export default Page
