enum AgentEventType { chunk, toolCall, toolResult, done, error, unknown }

class AgentEvent {
  final AgentEventType type;
  final Map<String, dynamic> data;

  AgentEvent({required this.type, required this.data});
}
