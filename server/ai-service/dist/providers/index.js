import { circuitBreaker, handleAll, ConsecutiveBreaker, ExponentialBackoff, retry, wrap, CircuitState, } from 'cockatiel';
import { createOpenAI } from '@ai-sdk/openai';
export class ModelProviderManager {
    providers = [];
    circuitBreakers = new Map();
    lastProviderErrors = new Map();
    constructor() {
        this.initDefaultProviders();
    }
    initDefaultProviders() {
        this.providers = [
            {
                id: 'openai-primary',
                name: '9Router / Primary Model',
                type: 'openai',
                apiKey: process.env.OPENAI_API_KEY || process.env.NINEROUTER_KEY || '',
                baseURL: process.env.OPENAI_BASE_URL || process.env.NINEROUTER_URL || 'http://localhost:20128/v1',
                model: process.env.OPENAI_MODEL || 'gemini/gemini-3.5-flash-lite',
                priority: 1,
                enabled: true,
            },
            {
                id: 'openrouter-secondary',
                name: 'OpenRouter Claude 3.5 Sonnet',
                type: 'openrouter',
                apiKey: process.env.OPENROUTER_API_KEY || '',
                baseURL: 'https://openrouter.ai/api/v1',
                model: 'anthropic/claude-3.5-sonnet',
                priority: 2,
                enabled: Boolean(process.env.OPENROUTER_API_KEY),
            },
            {
                id: 'deepseek-tertiary',
                name: 'DeepSeek Chat',
                type: 'deepseek',
                apiKey: process.env.DEEPSEEK_API_KEY || '',
                baseURL: process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com/v1',
                model: 'deepseek-chat',
                priority: 3,
                enabled: Boolean(process.env.DEEPSEEK_API_KEY),
            },
            {
                id: 'ollama-fallback',
                name: 'Local Ollama Fallback',
                type: 'ollama',
                baseURL: process.env.OLLAMA_BASE_URL || 'http://localhost:11434/v1',
                model: process.env.OLLAMA_MODEL || 'llama3:8b',
                priority: 4,
                enabled: true,
            },
        ];
        // Initialize circuit breakers for each provider
        for (const provider of this.providers) {
            const breaker = circuitBreaker(handleAll, {
                halfOpenAfter: 30 * 1000, // 30s
                breaker: new ConsecutiveBreaker(3), // Open circuit after 3 consecutive failures
            });
            breaker.onBreak(() => {
                console.warn(`[CircuitBreaker] Opened for provider: ${provider.name} (${provider.id})`);
            });
            breaker.onReset(() => {
                console.info(`[CircuitBreaker] Reset for provider: ${provider.name} (${provider.id})`);
            });
            this.circuitBreakers.set(provider.id, breaker);
        }
    }
    getModelInstance(provider, requestedModel) {
        const client = createOpenAI({
            apiKey: provider.apiKey || 'ollama',
            baseURL: provider.baseURL,
        });
        const modelName = requestedModel && provider.priority === 1 ? requestedModel : provider.model;
        return client.chat(modelName);
    }
    /**
     * Execute an AI operation with automatic fallback across configured providers
     */
    async executeWithFallback(operation, requestedModel) {
        const sortedProviders = [...this.providers]
            .filter((p) => p.enabled)
            .sort((a, b) => a.priority - b.priority);
        let lastError = null;
        const skippedOpen = [];
        for (const provider of sortedProviders) {
            const breaker = this.circuitBreakers.get(provider.id);
            if (breaker && breaker.state === CircuitState.Open) {
                console.warn(`[Router] Skipping ${provider.name} because circuit breaker is OPEN.`);
                skippedOpen.push(provider.id);
                continue;
            }
            try {
                const model = this.getModelInstance(provider, requestedModel);
                const retryPolicy = retry(handleAll, {
                    maxAttempts: 2,
                    backoff: new ExponentialBackoff({ initialDelay: 500, maxDelay: 2000 }),
                });
                const policy = breaker ? wrap(breaker, retryPolicy) : retryPolicy;
                const result = await policy.execute(async () => {
                    return await operation(model, provider);
                });
                this.lastProviderErrors.delete(provider.id);
                return { result, provider };
            }
            catch (err) {
                lastError = err;
                const errMsg = err instanceof Error ? err.message : String(err);
                this.lastProviderErrors.set(provider.id, errMsg);
                console.error(`[Router] Provider ${provider.name} (${provider.id}) failed:`, errMsg);
            }
        }
        const lastErrText = lastError instanceof Error
            ? lastError.message
            : lastError
                ? String(lastError)
                : skippedOpen.length > 0
                    ? `All enabled providers have OPEN circuit breakers (${skippedOpen
                        .map((id) => `${id}: ${this.lastProviderErrors.get(id) || 'open'}`)
                        .join('; ')})`
                    : 'No enabled AI providers available';
        throw new Error(`All AI providers failed in fallback chain. Last error: ${lastErrText}`);
    }
    getCircuitStatuses() {
        return this.providers.map((p) => {
            const breaker = this.circuitBreakers.get(p.id);
            return {
                id: p.id,
                name: p.name,
                type: p.type,
                model: p.model,
                state: breaker ? (breaker.state === CircuitState.Open ? 'OPEN' : breaker.state === CircuitState.HalfOpen ? 'HALF_OPEN' : 'CLOSED') : 'UNKNOWN',
            };
        });
    }
}
export const modelProviderManager = new ModelProviderManager();
