export async function fetchGraphQL(query: string, variables = {}, token: string | null = null) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  // If a token is provided (or stored in localStorage), attach it as a Bearer token
  const authToken = token || localStorage.getItem('token');
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  const response = await fetch('http://localhost:4000/graphql', {
    method: 'POST',
    headers,
    body: JSON.stringify({ query, variables }),
  });

  const json = await response.json();
  if (json.errors) {
    console.error('GraphQL Error:', json.errors);
    throw new Error(json.errors[0].message);
  }

  return json.data;
}