export function useAirlinkApi() {
  const config = useRuntimeConfig();
  async function request<T>(path: string, options: any = {}): Promise<T> {
    const token = import.meta.client
      ? localStorage.getItem("airlink_token")
      : null;
    return await $fetch<T>(`${config.public.apiBase}${path}`, {
      ...options,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    });
  }
  return { request };
}
