import { QueryClient } from '@tanstack/react-query'
import { QueryClientConsumer } from '@suspensive/react-query'

const queryClient = new QueryClient()
const queryClientContext = createContext(queryClient)

const PostRefreshButton = () => {
  return (
    <QueryClientConsumer context={queryClientContext}>
      {(queryClient) => (
        <button
          onClick={() =>
            queryClient.invalidateQueries({
              queryKey: ['posts'],
            })
          }
        >
          Posts refresh
        </button>
      )}
    </QueryClientConsumer>
  )
}

const WithoutContext = () => <QueryClientConsumer>{(queryClient) => null}</QueryClientConsumer>

const WithSpreadProps = (props) => (
  <QueryClientConsumer {...props} context={queryClientContext}>
    {(queryClient) => null}
  </QueryClientConsumer>
)
