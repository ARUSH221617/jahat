import 'dart:async';
import 'dart:ui';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_highlight/flutter_highlight.dart';
import 'package:flutter_highlight/themes/atom-one-dark.dart';
import 'package:flutter_highlight/themes/atom-one-light.dart';
import 'package:flutter_markdown/flutter_markdown.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/core/app_notifier.dart';
import 'package:intl/intl.dart';
import 'package:jahat/widgets/chat_template.dart';
import 'package:jahat/widgets/voice_recorder_widget.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/models/agent_event.dart';
import 'package:jahat/models/ai_chat.dart';
import 'package:jahat/utils/env.dart';
import 'package:jahat/config/theme.dart'
    as theme_provider; // Import the central theme
import 'package:image_picker/image_picker.dart';

import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:markdown/markdown.dart' as md;
import 'package:url_launcher/url_launcher.dart';

/// Represents a chat message.
class ChatMessage {
  /// The unique identifier of the message.
  final String id;

  /// The content of the message.
  final String content;

  /// Whether the message was sent by the user.
  final bool isUser;

  /// The timestamp of the message.
  final DateTime timestamp;

  /// The status of the message.
  final MessageStatus status;

  /// A list of suggested replies.
  final List<String>? suggestions;

  /// The path to the image, if any.
  final String? imagePath;

  /// The tools used to generate the message.
  final List<Map<String, dynamic>>? toolsUsed;

  /// Creates a [ChatMessage].
  ChatMessage({
    required this.id,
    required this.content,
    required this.isUser,
    required this.timestamp,
    this.status = MessageStatus.sent,
    this.suggestions,
    this.imagePath,
    this.toolsUsed,
  });

  /// Creates a copy of the [ChatMessage] with the given fields replaced with the new values.
  ChatMessage copyWith({
    String? id,
    String? content,
    bool? isUser,
    DateTime? timestamp,
    MessageStatus? status,
    List<String>? suggestions,
    String? imagePath,
    List<Map<String, dynamic>>? toolsUsed,
  }) {
    return ChatMessage(
      id: id ?? this.id,
      content: content ?? this.content,
      isUser: isUser ?? this.isUser,
      timestamp: timestamp ?? this.timestamp,
      status: status ?? this.status,
      suggestions: suggestions ?? this.suggestions,
      imagePath: imagePath ?? this.imagePath,
      toolsUsed: toolsUsed ?? this.toolsUsed,
    );
  }
}

/// The status of a chat message.
enum MessageStatus { sending, sent, error }

/// Represents the state of the chat.
class ChatState {
  static const Object _unset = Object();

  /// The list of messages in the chat.
  final List<ChatMessage> messages;

  /// The list of chat sessions.
  final List<AiChatSession> sessions;

  /// The active chat session uid.
  final String? activeSessionId;

  /// Current session list page.
  final int sessionsPage;

  /// Whether there are more sessions to load.
  final bool hasMoreSessions;

  /// Whether more sessions are loading.
  final bool isLoadingMoreSessions;

  /// Whether sessions are loading.
  final bool isSessionsLoading;

  /// Session loading error.
  final String? sessionsError;

  /// Whether messages are loading.
  final bool isMessagesLoading;

  /// Message loading error.
  final String? messagesError;

  /// Whether the AI is typing.
  final bool isTyping;

  /// Whether the AI is thinking
  final bool isThinking;

  /// An error message, if any.
  final String? error;

  /// Creates a [ChatState].
  ChatState({
    this.messages = const [],
    this.sessions = const [],
    this.activeSessionId,
    this.sessionsPage = 1,
    this.hasMoreSessions = true,
    this.isLoadingMoreSessions = false,
    this.isSessionsLoading = false,
    this.sessionsError,
    this.isMessagesLoading = false,
    this.messagesError,
    this.isTyping = false,
    this.isThinking = false,
    this.error,
  });

  /// Creates a copy of the [ChatState] with the given fields replaced with the new values.
  ChatState copyWith({
    List<ChatMessage>? messages,
    List<AiChatSession>? sessions,
    String? activeSessionId,
    int? sessionsPage,
    bool? hasMoreSessions,
    bool? isLoadingMoreSessions,
    bool? isSessionsLoading,
    Object? sessionsError = _unset,
    bool? isMessagesLoading,
    Object? messagesError = _unset,
    bool? isTyping,
    bool? isThinking,
    Object? error = _unset,
  }) {
    return ChatState(
      messages: messages ?? this.messages,
      sessions: sessions ?? this.sessions,
      activeSessionId: activeSessionId ?? this.activeSessionId,
      sessionsPage: sessionsPage ?? this.sessionsPage,
      hasMoreSessions: hasMoreSessions ?? this.hasMoreSessions,
      isLoadingMoreSessions:
          isLoadingMoreSessions ?? this.isLoadingMoreSessions,
      isSessionsLoading: isSessionsLoading ?? this.isSessionsLoading,
      sessionsError: sessionsError == _unset
          ? this.sessionsError
          : sessionsError as String?,
      isMessagesLoading: isMessagesLoading ?? this.isMessagesLoading,
      messagesError: messagesError == _unset
          ? this.messagesError
          : messagesError as String?,
      isTyping: isTyping ?? this.isTyping,
      isThinking: isThinking ?? this.isThinking,
      error: error == _unset ? this.error : error as String?,
    );
  }
}

/// A notifier for the chat state.
class ChatNotifier extends AppNotifier<ChatState> {
  ApiService? _apiService;

  ApiService get apiService =>
      _apiService ??
      (refOrNull != null
          ? ref.read(apiServiceProvider)
          : ApiService.forTesting());

  @override
  ChatState build() {
    try {
      _apiService ??= ref.watch(apiServiceProvider);
    } catch (_) {}
    return ChatState();
  }

  // AI request defaults (optional)
  static final String? _aiProvider =
      Env.get('AI_DEFAULT_PROVIDER', defaultValue: '').isEmpty
      ? null
      : Env.get('AI_DEFAULT_PROVIDER');
  static final String? _aiModel =
      Env.get('AI_DEFAULT_MODEL', defaultValue: '').isEmpty
      ? null
      : Env.get('AI_DEFAULT_MODEL');
  static final String? _aiPresetId =
      Env.get('AI_DEFAULT_PRESET_ID', defaultValue: '').isEmpty
      ? null
      : Env.get('AI_DEFAULT_PRESET_ID');
  static const int _historyPage = 1;
  static const int _historyLimit = 20;
  static const int _sessionsPageSize = 20;
  bool _sessionsInitialized = false;
  bool _isCreatingSession = false;

  /// Creates a [ChatNotifier].
  ChatNotifier([this._apiService]);

  Future<void> initializeSessions() async {
    if (_sessionsInitialized) {
      return;
    }
    _sessionsInitialized = true;
    await _loadSessions();
  }

  Future<void> refreshSessions() async {
    await _loadSessions();
  }

  Future<void> loadMoreSessions() async {
    await _loadSessions(append: true);
  }

  Future<void> _loadSessions({bool append = false}) async {
    if (append) {
      if (state.isLoadingMoreSessions || !state.hasMoreSessions) {
        return;
      }
      state = state.copyWith(isLoadingMoreSessions: true, sessionsError: null);
    } else {
      state = state.copyWith(
        isSessionsLoading: true,
        sessionsError: null,
        sessionsPage: 1,
        hasMoreSessions: true,
      );
    }
    try {
      final page = append ? state.sessionsPage + 1 : 1;
      final response = await apiService.getAiChats(
        page: page,
        limit: _sessionsPageSize,
      );
      final data = response['data'];
      final rawChats =
          response['chats'] ?? (data is Map ? data['chats'] : null);
      final fetched = _parseSessions(rawChats);
      final hasMore = fetched.length >= _sessionsPageSize;
      final sessions = append
          ? _mergeSessions(state.sessions, fetched)
          : fetched;
      if (!mounted) return;
      state = state.copyWith(
        sessions: sessions,
        sessionsPage: page,
        hasMoreSessions: hasMore,
        isSessionsLoading: append ? state.isSessionsLoading : false,
        isLoadingMoreSessions: append ? false : state.isLoadingMoreSessions,
        sessionsError: null,
      );
    } catch (e) {
      if (!mounted) return;
      state = state.copyWith(
        isSessionsLoading: append ? state.isSessionsLoading : false,
        isLoadingMoreSessions: append ? false : state.isLoadingMoreSessions,
        sessionsError: e.toString(),
      );
    }
  }

  Future<void> startNewSession() async {
    if (_isCreatingSession) {
      return;
    }
    _isCreatingSession = true;
    try {
      final session = await _createSession();
      if (!mounted) return;
      if (session == null) {
        state = state.copyWith(
          messagesError: 'Failed to create a new chat session.',
        );
        return;
      }
      state = state.copyWith(
        activeSessionId: session.sessionUid,
        messages: const [],
        isMessagesLoading: false,
        messagesError: null,
        isTyping: false,
        isThinking: false,
      );
    } catch (e) {
      if (!mounted) return;
      state = state.copyWith(messagesError: e.toString());
    } finally {
      _isCreatingSession = false;
    }
  }

  Future<void> selectSession(String sessionUid) async {
    if (state.activeSessionId == sessionUid && !state.isMessagesLoading) {
      return;
    }
    state = state.copyWith(activeSessionId: sessionUid);
    await loadSessionMessages(sessionUid);
  }

  Future<void> renameSession(String sessionUid, String title) async {
    final trimmed = title.trim();
    if (trimmed.isEmpty) {
      return;
    }
    try {
      final response = await apiService.updateAiChat(
        sessionUid,
        title: trimmed,
      );
      final data = response['data'];
      final chat = response['chat'] ?? (data is Map ? data['chat'] : null);
      if (chat is Map) {
        final updated = AiChatSession.fromMap(Map<String, dynamic>.from(chat));
        _updateSession(updated);
      }
    } catch (e) {
      if (!mounted) return;
      state = state.copyWith(sessionsError: e.toString());
    }
  }

  Future<void> deleteSession(String sessionUid) async {
    try {
      final deleted = await apiService.deleteAiChat(sessionUid);
      if (!deleted) {
        return;
      }
      final updatedSessions = state.sessions
          .where((session) => session.sessionUid != sessionUid)
          .toList();
      final wasActive = state.activeSessionId == sessionUid;
      state = state.copyWith(sessions: updatedSessions);
      if (wasActive) {
        resetActiveSession();
      }
    } catch (e) {
      if (!mounted) return;
      state = state.copyWith(sessionsError: e.toString());
    }
  }

  Future<void> loadSessionMessages(String sessionUid) async {
    state = state.copyWith(
      isMessagesLoading: true,
      messagesError: null,
      messages: const [],
    );
    try {
      final response = await apiService.getAiChat(sessionUid);
      final data = response['data'];
      final chat = response['chat'] ?? (data is Map ? data['chat'] : null);
      if (chat is Map) {
        final updated = AiChatSession.fromMap(Map<String, dynamic>.from(chat));
        _updateSession(updated);
      }
      final rawMessages =
          response['messages'] ?? (data is Map ? data['messages'] : null);
      final messages = _parseMessages(rawMessages);
      if (!mounted) return;
      state = state.copyWith(
        messages: messages,
        isMessagesLoading: false,
        messagesError: null,
        isTyping: false,
        isThinking: false,
      );
    } catch (e) {
      if (!mounted) return;
      state = state.copyWith(
        isMessagesLoading: false,
        messagesError: e.toString(),
      );
    }
  }

  Future<AiChatSession?> _createSession() async {
    final response = await apiService.createAiChat();
    final data = response['data'];
    final chat = response['chat'] ?? (data is Map ? data['chat'] : null);
    if (chat is Map) {
      final session = AiChatSession.fromMap(Map<String, dynamic>.from(chat));
      final updatedSessions = _upsertSession(
        state.sessions,
        session,
        insertAtTop: true,
      );
      state = state.copyWith(sessions: updatedSessions, sessionsError: null);
      return session;
    }
    return null;
  }

  Future<String?> _ensureActiveSession() async {
    if (state.activeSessionId != null) {
      return state.activeSessionId;
    }
    await startNewSession();
    return state.activeSessionId;
  }

  void resetActiveSession() {
    state = state.copyWith(
      activeSessionId: null,
      messages: const [],
      isMessagesLoading: false,
      messagesError: null,
      isTyping: false,
      isThinking: false,
      error: null,
    );
  }

  List<AiChatSession> _parseSessions(dynamic rawChats) {
    if (rawChats is! List) {
      return [];
    }
    final sessions = <AiChatSession>[];
    for (final item in rawChats) {
      if (item is Map<String, dynamic>) {
        sessions.add(AiChatSession.fromMap(item));
      } else if (item is Map) {
        sessions.add(AiChatSession.fromMap(Map<String, dynamic>.from(item)));
      }
    }
    return sessions;
  }

  List<ChatMessage> _parseMessages(dynamic rawMessages) {
    if (rawMessages is! List) {
      return [];
    }
    final messages = <ChatMessage>[];
    for (final item in rawMessages) {
      if (item is Map<String, dynamic>) {
        final aiMessage = AiChatMessage.fromMap(item);
        messages.add(_mapAiMessageToChatMessage(aiMessage));
      } else if (item is Map) {
        final aiMessage = AiChatMessage.fromMap(
          Map<String, dynamic>.from(item),
        );
        messages.add(_mapAiMessageToChatMessage(aiMessage));
      }
    }
    return messages;
  }

  ChatMessage _mapAiMessageToChatMessage(AiChatMessage message) {
    final timestamp = message.createdAt ?? message.updatedAt ?? DateTime.now();
    return ChatMessage(
      id: message.id?.toString() ?? timestamp.millisecondsSinceEpoch.toString(),
      content: message.content,
      isUser: message.role == 'user',
      timestamp: timestamp,
    );
  }

  void _updateSession(AiChatSession session, {bool moveToTop = false}) {
    final updatedSessions = List<AiChatSession>.from(state.sessions);
    final index = updatedSessions.indexWhere(
      (s) => s.sessionUid == session.sessionUid,
    );
    if (index == -1) {
      if (moveToTop) {
        updatedSessions.insert(0, session);
      } else {
        updatedSessions.add(session);
      }
    } else {
      updatedSessions[index] = session;
      if (moveToTop && index != 0) {
        updatedSessions.removeAt(index);
        updatedSessions.insert(0, session);
      }
    }
    state = state.copyWith(sessions: updatedSessions);
  }

  List<AiChatSession> _upsertSession(
    List<AiChatSession> sessions,
    AiChatSession session, {
    bool insertAtTop = false,
  }) {
    final updated = sessions
        .where((item) => item.sessionUid != session.sessionUid)
        .toList();
    if (insertAtTop) {
      updated.insert(0, session);
    } else {
      updated.add(session);
    }
    return updated;
  }

  List<AiChatSession> _mergeSessions(
    List<AiChatSession> existing,
    List<AiChatSession> incoming,
  ) {
    final map = <String, AiChatSession>{};
    for (final session in existing) {
      map[session.sessionUid] = session;
    }
    for (final session in incoming) {
      map[session.sessionUid] = session;
    }
    return map.values.toList();
  }

  void _touchActiveSession(DateTime time) {
    final sessionId = state.activeSessionId;
    if (sessionId == null) {
      return;
    }
    final index = state.sessions.indexWhere((s) => s.sessionUid == sessionId);
    if (index == -1) {
      return;
    }
    final session = state.sessions[index];
    final updated = session.copyWith(lastMessageAt: time, updatedAt: time);
    _updateSession(updated, moveToTop: true);
  }

  void _updateSessionTitle() {
    final sessionId = state.activeSessionId;
    if (sessionId == null) {
      return;
    }
    final sessionIndex = state.sessions.indexWhere(
      (s) => s.sessionUid == sessionId,
    );
    if (sessionIndex == -1) {
      return;
    }
    final session = state.sessions[sessionIndex];
    final title = session.title?.trim() ?? '';
    if (title.isNotEmpty) {
      return;
    }
    unawaited(_loadSessionTitle(sessionId, title));
  }

  Future<void> _loadSessionTitle(String sessionId, String title) async {
    try {
      final response = await apiService.getAiChat(sessionId);
      final data = response['data'];
      final chat = response['chat'] ?? (data is Map ? data['chat'] : null);
      if (chat is Map) {
        final updated = AiChatSession.fromMap(Map<String, dynamic>.from(chat));
        _updateSession(updated);
      }
    } catch (e) {
      if (!mounted) return;
      state = state.copyWith(sessionsError: e.toString());
    }
  }

  /// Sends an image message.
  ///
  /// - [imagePath]: The path to the image file.
  Future<void> sendImageMessage(String imagePath) async {
    final sessionId = await _ensureActiveSession();
    if (sessionId == null) {
      state = state.copyWith(error: 'No active chat session available.');
      return;
    }
    final userMessage = ChatMessage(
      id: DateTime.now().millisecondsSinceEpoch.toString(),
      content: '', // Empty content for image-only message, or we could add description
      isUser: true,
      timestamp: DateTime.now(),
      imagePath: imagePath,
    );
    // Append user message
    state = state.copyWith(messages: [...state.messages, userMessage]);
    _touchActiveSession(DateTime.now());
    // Simulate AI typing
    state = state.copyWith(isTyping: true);

    try {
      final messages = [
        {'role': 'user', 'content': '[User sent an image]'},
      ];
      final response = await apiService.callAiText(
        messages: messages,
        presetId: _aiPresetId,
        provider: _aiProvider,
        model: _aiModel,
        sessionId: sessionId,
        historyPage: _historyPage,
        historyLimit: _historyLimit,
      );

      final extracted = _extractAiText(response);
      final aiContent = extracted.isNotEmpty ? extracted : 'Image received';

      final aiMessage = ChatMessage(
        id: DateTime.now().millisecondsSinceEpoch.toString(),
        content: aiContent,
        isUser: false,
        timestamp: DateTime.now(),
      );
      state = state.copyWith(
        messages: [...state.messages, aiMessage],
        isTyping: false,
      );
      _touchActiveSession(DateTime.now());
    } catch (e) {
      state = state.copyWith(isTyping: false, error: e.toString());
      // Show error in chat
      final errorMessage = ChatMessage(
        id: DateTime.now().millisecondsSinceEpoch.toString(),
        content: "Error: Unable to connect to AI server. ${e.toString()}",
        isUser: false,
        timestamp: DateTime.now(),
        status: MessageStatus.error,
      );
      state = state.copyWith(messages: [...state.messages, errorMessage]);
    }
  }

  /// Sends a message.
  ///
  /// - [content]: The content of the message.
  Future<void> sendMessage(String content) async {
    final sessionId = await _ensureActiveSession();
    if (sessionId == null) {
      state = state.copyWith(error: 'No active chat session available.');
      return;
    }
    final userMessage = ChatMessage(
      id: DateTime.now().millisecondsSinceEpoch.toString(),
      content: content,
      isUser: true,
      timestamp: DateTime.now(),
    );
    // Append user message
    state = state.copyWith(messages: [...state.messages, userMessage]);
    _touchActiveSession(DateTime.now());
    // Simulate AI typing
    state = state.copyWith(isTyping: true, isThinking: true);

    final aiMessageId = DateTime.now().microsecondsSinceEpoch.toString();
    final placeholder = ChatMessage(
      id: aiMessageId,
      content: '',
      isUser: false,
      timestamp: DateTime.now(),
      status: MessageStatus.sending,
      toolsUsed: const [],
    );
    state = state.copyWith(messages: [...state.messages, placeholder]);

    try {
      String streamedText = '';
      var receivedDelta = false;
      final streamedTools = <Map<String, dynamic>>[];

      final stream = apiService.sendAiTextStream(
        [
          {'role': 'user', 'content': content},
        ],
        presetId: _aiPresetId,
        provider: _aiProvider,
        model: _aiModel,
        sessionId: sessionId,
        historyPage: _historyPage,
        historyLimit: _historyLimit,
      );

      await for (final event in stream) {
        if (!mounted) return;
        state = state.copyWith(isThinking: false);

        switch (event.type) {
          case AgentEventType.chunk:
            final delta = _extractStreamDelta(event.data);
            if (delta.isEmpty) {
              break;
            }
            streamedText += delta;
            _updateMessageById(
              aiMessageId,
              content: streamedText,
              status: MessageStatus.sending,
            );
            if (!receivedDelta) {
              receivedDelta = true;
              state = state.copyWith(isTyping: false);
            }
            break;
          case AgentEventType.done:
            final finalText = _extractAiText(event.data);
            if (finalText.isNotEmpty &&
                finalText.length >= streamedText.length) {
              streamedText = finalText;
            }
            _updateMessageById(
              aiMessageId,
              content: streamedText,
              status: MessageStatus.sent,
              suggestions: _extractSuggestions(event.data),
              toolsUsed: _mergeToolsUsed(
                streamedTools,
                _extractToolsUsed(event.data),
              ),
            );
            _updateSessionTitle();
            state = state.copyWith(isTyping: false);
            _touchActiveSession(DateTime.now());
            return;
          case AgentEventType.error:
            final errorMessage = _extractStreamError(event.data);
            state = state.copyWith(isTyping: false, error: errorMessage);
            _updateMessageById(
              aiMessageId,
              content: "Error: $errorMessage",
              status: MessageStatus.error,
            );
            return;
          case AgentEventType.toolCall:
            final toolEntry = _normalizeToolEntry(
              event.data,
              status: 'requested',
            );
            _trackToolEntry(streamedTools, toolEntry);
            _updateMessageById(
              aiMessageId,
              toolsUsed: _snapshotTools(streamedTools),
            );
            break;
          case AgentEventType.toolResult:
            final toolEntry = _normalizeToolEntry(
              event.data,
              status: 'completed',
            );
            _trackToolEntry(streamedTools, toolEntry);
            _updateMessageById(
              aiMessageId,
              toolsUsed: _snapshotTools(streamedTools),
            );
            break;
          case AgentEventType.unknown:
            break;
        }
      }

      if (!mounted) return;
      _finalizeStreamedMessage(aiMessageId, streamedText);
      _touchActiveSession(DateTime.now());
    } catch (e) {
      if (!mounted) return;

      state = state.copyWith(isTyping: false, error: e.toString());

      _updateMessageById(
        aiMessageId,
        content: "Error: ${e.toString()}",
        status: MessageStatus.error,
      );
    }
  }

  String _extractAiText(Map<String, dynamic> response) {
    final direct =
        response['text'] ?? response['message'] ?? response['response'];
    if (direct is String && direct.isNotEmpty) {
      return direct;
    }
    final data = response['data'];
    if (data is String) {
      return data;
    }
    if (data is Map) {
      final nested = data['text'] ?? data['message'] ?? data['response'];
      if (nested is String && nested.isNotEmpty) {
        return nested;
      }
    }
    return response.toString();
  }

  String _extractStreamDelta(Map<String, dynamic> data) {
    final delta =
        data['delta'] ?? data['text'] ?? data['chunk'] ?? data['content'];
    if (delta is String) {
      return delta;
    }
    return '';
  }

  String _extractStreamError(Map<String, dynamic> data) {
    final error = data['error'] ?? data['message'];
    if (error is String && error.isNotEmpty) {
      return error;
    }
    return data.toString();
  }

  List<String>? _extractSuggestions(Map<String, dynamic> response) {
    final suggestions = response['suggestions'];
    if (suggestions is List) {
      return suggestions.whereType<String>().toList();
    }
    final data = response['data'];
    if (data is Map && data['suggestions'] is List) {
      return (data['suggestions'] as List).whereType<String>().toList();
    }
    return null;
  }

  Map<String, dynamic> _normalizeToolEntry(
    Map<String, dynamic> entry, {
    String? status,
  }) {
    final normalized = Map<String, dynamic>.from(entry);
    final toolName =
        normalized['toolName'] ??
        normalized['name'] ??
        normalized['tool'] ??
        normalized['type'];
    if (toolName != null) {
      normalized['toolName'] = toolName.toString();
    }
    if (status != null && normalized['toolStatus'] == null) {
      normalized['toolStatus'] = status;
    }
    final normalizedName = normalized['toolName'];
    if (normalizedName == null ||
        (normalizedName is String && normalizedName.trim().isEmpty)) {
      normalized['toolName'] = 'unknown';
    }
    if (normalized['toolId'] == null && normalized['id'] != null) {
      normalized['toolId'] = normalized['id'];
    }
    return normalized;
  }

  List<Map<String, dynamic>> _normalizeToolEntries(
    List<dynamic> raw, {
    String? status,
  }) {
    final entries = <Map<String, dynamic>>[];
    for (final item in raw) {
      if (item is Map<String, dynamic>) {
        entries.add(_normalizeToolEntry(item, status: status));
      } else if (item is Map) {
        entries.add(
          _normalizeToolEntry(Map<String, dynamic>.from(item), status: status),
        );
      }
    }
    return entries;
  }

  String _toolEntryKey(Map<String, dynamic> entry) {
    final toolId = entry['toolId'] ?? entry['id'];
    if (toolId != null) {
      return 'id:$toolId';
    }
    final toolName = entry['toolName'] ?? entry['name'];
    if (toolName != null) {
      return 'name:$toolName';
    }
    return entry.toString();
  }

  void _trackToolEntry(
    List<Map<String, dynamic>> target,
    Map<String, dynamic> entry,
  ) {
    final key = _toolEntryKey(entry);
    final existingIndex = target.indexWhere(
      (tool) => _toolEntryKey(tool) == key,
    );
    if (existingIndex == -1) {
      target.add(entry);
    } else {
      target[existingIndex] = {...target[existingIndex], ...entry};
    }
  }

  List<Map<String, dynamic>> _snapshotTools(List<Map<String, dynamic>> tools) {
    return tools.map((tool) => Map<String, dynamic>.from(tool)).toList();
  }

  List<Map<String, dynamic>>? _mergeToolsUsed(
    List<Map<String, dynamic>>? primary,
    List<Map<String, dynamic>>? secondary,
  ) {
    final merged = <Map<String, dynamic>>[];
    if (primary != null) {
      for (final tool in primary) {
        _trackToolEntry(merged, tool);
      }
    }
    if (secondary != null) {
      for (final tool in secondary) {
        _trackToolEntry(merged, tool);
      }
    }
    if (merged.isEmpty) {
      return null;
    }
    return _snapshotTools(merged);
  }

  List<Map<String, dynamic>>? _extractToolsUsed(Map<String, dynamic> response) {
    final fromRoot = _extractToolsFromPayload(response);
    if (fromRoot != null) {
      return fromRoot;
    }
    final data = response['data'];
    if (data is Map) {
      return _extractToolsFromPayload(Map<String, dynamic>.from(data));
    }
    return null;
  }

  List<Map<String, dynamic>>? _extractToolsFromPayload(
    Map<String, dynamic> payload,
  ) {
    final toolsUsed = payload['toolsUsed'];
    if (toolsUsed is List) {
      final normalized = _normalizeToolEntries(toolsUsed);
      if (normalized.isNotEmpty) {
        return normalized;
      }
    }
    final toolCalls = payload['toolCalls'];
    final toolResults = payload['toolResults'];
    final collected = <Map<String, dynamic>>[];
    if (toolCalls is List) {
      collected.addAll(_normalizeToolEntries(toolCalls, status: 'requested'));
    }
    if (toolResults is List) {
      collected.addAll(_normalizeToolEntries(toolResults, status: 'completed'));
    }
    if (collected.isEmpty) {
      return null;
    }
    return _mergeToolsUsed(collected, null);
  }

  void _updateMessageById(
    String id, {
    String? content,
    MessageStatus? status,
    List<String>? suggestions,
    List<Map<String, dynamic>>? toolsUsed,
  }) {
    final msgIndex = state.messages.indexWhere((m) => m.id == id);
    if (msgIndex == -1) {
      return;
    }
    final currentMsg = state.messages[msgIndex];
    final updatedMsg = currentMsg.copyWith(
      content: content ?? currentMsg.content,
      status: status ?? currentMsg.status,
      suggestions: suggestions ?? currentMsg.suggestions,
      toolsUsed: toolsUsed ?? currentMsg.toolsUsed,
    );
    final updatedMessages = List<ChatMessage>.from(state.messages);
    updatedMessages[msgIndex] = updatedMsg;
    state = state.copyWith(messages: updatedMessages);
  }

  void _finalizeStreamedMessage(String id, String streamedText) {
    final msgIndex = state.messages.indexWhere((m) => m.id == id);
    if (msgIndex == -1) {
      return;
    }
    final currentMsg = state.messages[msgIndex];
    if (currentMsg.status != MessageStatus.sending) {
      return;
    }
    final updatedMsg = currentMsg.copyWith(
      content: streamedText.isNotEmpty ? streamedText : currentMsg.content,
      status: MessageStatus.sent,
    );
    final updatedMessages = List<ChatMessage>.from(state.messages);
    updatedMessages[msgIndex] = updatedMsg;
    state = state.copyWith(messages: updatedMessages, isTyping: false);
  }

  /// Clears the chat.
  void clearChat() {
    state = state.copyWith(
      messages: const [],
      isTyping: false,
      isThinking: false,
      error: null,
      messagesError: null,
      isMessagesLoading: false,
    );
  }
}

/// A provider for the chat notifier.
final chatProvider = NotifierProvider<ChatNotifier, ChatState>(
  ChatNotifier.new,
);

/// A page that allows the user to chat with an AI.
class ChatWithAIPage extends ConsumerStatefulWidget {
  /// Creates a [ChatWithAIPage].
  const ChatWithAIPage({super.key});
  @override
  ConsumerState<ChatWithAIPage> createState() => _ChatWithAIPageState();
}

class _ChatWithAIPageState extends ConsumerState<ChatWithAIPage>
    with TickerProviderStateMixin {
  final TextEditingController _messageController = TextEditingController();
  final ScrollController _scrollController = ScrollController();
  final FocusNode _focusNode = FocusNode();
  late AnimationController _animationController;
  bool _showScrollToBottom = false;
  bool _isUserAtBottom = true;
  bool _scrollScheduled = false;
  static const double _autoScrollThreshold = 120.0;
  ProviderSubscription<ChatState>? _chatStateSubscription;
  final ImagePicker _picker = ImagePicker();
  bool _isRecording = false;
  bool _isTranscribing = false;

  @override
  void initState() {
    super.initState();
    _animationController = AnimationController(
      duration: const Duration(milliseconds: 300),
      vsync: this,
    );
    _chatStateSubscription = ref.listenManual<ChatState>(
      chatProvider,
      (previous, next) => _handleChatStateChange(previous, next),
    );
    Future.microtask(() {
      ref.read(chatProvider.notifier).initializeSessions();
    });
  }

  void _handleChatStateChange(ChatState? previous, ChatState next) {
    if (!_isUserAtBottom) {
      return;
    }
    if (!_shouldAutoScroll(previous, next)) {
      return;
    }
    _scheduleAutoScroll();
  }

  bool _shouldAutoScroll(ChatState? previous, ChatState next) {
    if (previous == null) {
      return next.messages.isNotEmpty || next.isTyping || next.isThinking;
    }
    final previousMessages = previous.messages;
    final nextMessages = next.messages;
    final lengthChanged = previousMessages.length != nextMessages.length;
    var lastMessageChanged = false;
    if (!lengthChanged &&
        previousMessages.isNotEmpty &&
        nextMessages.isNotEmpty) {
      final previousLast = previousMessages.last;
      final nextLast = nextMessages.last;
      if (previousLast.id != nextLast.id) {
        lastMessageChanged = true;
      } else if (previousLast.content != nextLast.content ||
          previousLast.status != nextLast.status) {
        lastMessageChanged = true;
      }
    }
    final typingChanged =
        previous.isTyping != next.isTyping ||
        previous.isThinking != next.isThinking;
    return lengthChanged || lastMessageChanged || typingChanged;
  }

  void _scheduleAutoScroll() {
    if (_scrollScheduled) {
      return;
    }
    _scrollScheduled = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _scrollScheduled = false;
      if (!mounted || !_isUserAtBottom) {
        return;
      }
      _scrollToBottom(animated: false);
    });
  }

  bool _handleScrollNotification(ScrollNotification notification) {
    if (!_scrollController.hasClients) {
      return false;
    }
    final isUserScroll =
        notification is UserScrollNotification ||
        (notification is ScrollUpdateNotification &&
            notification.dragDetails != null);
    if (!isUserScroll) {
      return false;
    }
    final metrics = notification.metrics;
    final isAtBottom = metrics.extentAfter <= _autoScrollThreshold;
    if (isAtBottom != _isUserAtBottom || _showScrollToBottom == isAtBottom) {
      if (mounted) {
        setState(() {
          _isUserAtBottom = isAtBottom;
          _showScrollToBottom = !isAtBottom;
        });
      }
    }
    return false;
  }

  @override
  void dispose() {
    _chatStateSubscription?.close();
    _messageController.dispose();
    _scrollController.dispose();
    _focusNode.dispose();
    _animationController.dispose();
    super.dispose();
  }

  void _scrollToBottom({bool animated = true}) {
    if (_scrollController.hasClients) {
      if (mounted) {
        setState(() {
          _isUserAtBottom = true;
          _showScrollToBottom = false;
        });
      }
      final target = _scrollController.position.maxScrollExtent;
      if (animated) {
        _scrollController.animateTo(
          target,
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeOut,
        );
      } else {
        _scrollController.jumpTo(target);
      }
    }
  }

  void _startDictation() {
    if (_isRecording || _isTranscribing) {
      return;
    }
    _focusNode.unfocus();
    setState(() {
      _isRecording = true;
    });
  }

  void _handleRecordingCancel() {
    if (!mounted) return;
    setState(() {
      _isRecording = false;
    });
  }

  Future<void> _handleRecordingComplete(String path) async {
    if (!mounted) return;
    setState(() {
      _isRecording = false;
    });
    await _transcribeAudio(path);
  }

  Future<void> _transcribeAudio(String path) async {
    if (_isTranscribing) {
      return;
    }
    setState(() {
      _isTranscribing = true;
    });

    try {
      final apiService = ref.read(apiServiceProvider);
      final response = await apiService.transcribeAiAudio(filePath: path);
      final transcript = _extractTranscript(response).trim();
      if (transcript.isEmpty) {
        _showSnackBar('No speech detected.');
        return;
      }
      _insertTranscriptAtCursor(transcript);
    } catch (e) {
      _showSnackBar('Transcription failed: $e');
    } finally {
      if (mounted) {
        setState(() {
          _isTranscribing = false;
        });
      }
    }
  }

  String _extractTranscript(Map<String, dynamic> response) {
    final direct = response['text'] ?? response['transcript'];
    if (direct is String && direct.isNotEmpty) {
      return direct;
    }
    final data = response['data'];
    if (data is Map) {
      final nested = data['text'] ?? data['transcript'];
      if (nested is String && nested.isNotEmpty) {
        return nested;
      }
    }
    return '';
  }

  void _insertTranscriptAtCursor(String transcript) {
    final value = _messageController.value;
    final text = value.text;
    var start = value.selection.start;
    var end = value.selection.end;

    if (start < 0 || end < 0) {
      start = text.length;
      end = text.length;
    }
    if (start > end) {
      final temp = start;
      start = end;
      end = temp;
    }

    final newText = text.replaceRange(start, end, transcript);
    final newSelection = TextSelection.collapsed(
      offset: start + transcript.length,
    );

    _messageController.value = value.copyWith(
      text: newText,
      selection: newSelection,
      composing: TextRange.empty,
    );
    _focusNode.requestFocus();
  }

  void _showSnackBar(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).clearSnackBars();
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: Theme.of(context).colorScheme.error,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final chatState = ref.watch(chatProvider);
    final chatNotifier = ref.read(chatProvider.notifier);
    final size = MediaQuery.of(context).size;
    final isDesktop = size.width > 900;
    final bottomInset = MediaQuery.of(context).padding.bottom;
    final historyItems = _buildHistoryItems(chatState);

    return ChatTemplate(
      showBackButton: false,
      chatHistory: historyItems,
      isHistoryLoading: chatState.isSessionsLoading,
      isHistoryLoadingMore: chatState.isLoadingMoreSessions,
      hasMoreHistory: chatState.hasMoreSessions,
      historyError: chatState.sessionsError,
      onRetryHistory: () {
        chatNotifier.refreshSessions();
      },
      onLoadMoreHistory: () {
        chatNotifier.loadMoreSessions();
      },
      onSelectHistory: (item) {
        HapticFeedback.lightImpact();
        chatNotifier.selectSession(item.id);
      },
      onRenameHistory: (item, title) {
        chatNotifier.renameSession(item.id, title);
      },
      onDeleteHistory: (item) {
        chatNotifier.deleteSession(item.id);
      },
      onNewConversation: () {
        HapticFeedback.lightImpact();
        chatNotifier.resetActiveSession();
        _messageController.clear();
        Future.delayed(const Duration(milliseconds: 100), _scrollToBottom);
      },
      child: Stack(
        children: [
          // Messages list or centered logo when empty
          Positioned.fill(
            child: Padding(
              padding: EdgeInsets.only(
                bottom: MediaQuery.of(context).padding.bottom,
              ),
              child: chatState.messages.isEmpty && !chatState.isTyping
                  ? (chatState.isMessagesLoading
                        ? _buildMessagesLoading()
                        : chatState.messagesError != null
                        ? _buildMessagesError(chatState.messagesError!)
                        : _buildEmptyState())
                  : (chatState.isMessagesLoading
                        ? _buildMessagesLoading()
                        : _buildMessagesList(chatState, isDesktop)),
            ),
          ),
          // Fixed input area with suggest box
          Positioned(
            left: 8,
            right: 8,
            bottom: 10,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                // Suggest box - only show when there are no messages
                if (chatState.messages.isEmpty &&
                    _messageController.text.isEmpty)
                  _buildSuggestBox(),
                const SizedBox(height: 8),
                _buildInputArea(context, chatNotifier),
              ],
            ),
          ),
          PositionedDirectional(
            start: 16,
            bottom: bottomInset + (_isRecording ? 90 : 140),
            child: IgnorePointer(
              ignoring: !_showScrollToBottom,
              child: AnimatedOpacity(
                opacity: _showScrollToBottom ? 1 : 0,
                duration: const Duration(milliseconds: 180),
                child: AnimatedScale(
                  scale: _showScrollToBottom ? 1 : 0.9,
                  duration: const Duration(milliseconds: 180),
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(16),
                    child: BackdropFilter(
                      filter: ImageFilter.blur(sigmaX: 10, sigmaY: 10),
                      child: Container(
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                            colors: [
                              Colors.white.withValues(alpha: 0.2),
                              Colors.white.withValues(alpha: 0.1),
                            ],
                          ),
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(
                            color: Colors.white.withValues(alpha: 0.2),
                            width: 1.5,
                          ),
                        ),
                        child: Material(
                          color: Colors.transparent,
                          child: InkWell(
                            borderRadius: BorderRadius.circular(16),
                            onTap: () {
                              HapticFeedback.lightImpact();
                              _scrollToBottom();
                            },
                            child: Container(
                              width: 40,
                              height: 40,
                              alignment: Alignment.center,
                              child: Icon(
                                Icons.keyboard_arrow_down_rounded,
                                color: Theme.of(context)
                                    .colorScheme
                                    .onSurfaceVariant,
                                size: 24,
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  // New method to build empty state with centered logo
  Widget _buildEmptyState() {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          SizedBox(
            width: 120,
            height: 120,
            child: Image.asset(
              "assets/images/logo.png",
              color: Theme.of(context).colorScheme.primaryContainer,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildMessagesLoading() {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          const CircularProgressIndicator(),
          const SizedBox(height: 12),
          Text(
            'در حال بارگذاری گفتگو...',
            style: Theme.of(context).textTheme.bodyMedium,
          ),
        ],
      ),
    );
  }

  Widget _buildMessagesError(String error) {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            Icons.cloud_off,
            size: 48,
            color: Theme.of(context).colorScheme.onSurfaceVariant,
          ),
          const SizedBox(height: 12),
          Text(
            'خطا در بارگذاری گفتگو',
            style: Theme.of(context).textTheme.titleMedium,
          ),
          const SizedBox(height: 6),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 24),
            child: Text(
              error,
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.bodySmall,
            ),
          ),
        ],
      ),
    );
  }

  List<ChatHistoryItem> _buildHistoryItems(ChatState chatState) {
    final sessions = List<AiChatSession>.from(chatState.sessions);
    sessions.sort((a, b) {
      final aTime =
          a.lastActivity ??
          a.createdAt ??
          DateTime.fromMillisecondsSinceEpoch(0);
      final bTime =
          b.lastActivity ??
          b.createdAt ??
          DateTime.fromMillisecondsSinceEpoch(0);
      return bTime.compareTo(aTime);
    });
    return sessions.map((session) {
      final timestamp =
          session.lastActivity ?? session.createdAt ?? DateTime.now();
      return ChatHistoryItem(
        id: session.sessionUid,
        title: session.displayTitle,
        timestamp: timestamp,
        isActive: session.sessionUid == chatState.activeSessionId,
        isPinned: false,
      );
    }).toList();
  }

  // New method to build suggest box
  Widget _buildSuggestBox() {
    final suggestions = [
      {
        "icon": Icons.card_travel_rounded,
        "label": "فلش کارت",
        "prompt": "4 تا فلش کارت در مورد افعال to be برام درست کن",
      },
      {
        "icon": Icons.transcribe_rounded,
        "label": "ترجمه متن",
        "prompt": "این جمله رو به انگلیسی ترجمه کن: «من دیروز به پارک رفتم.»",
      },
      {
        "icon": Icons.supervised_user_circle_rounded,
        "label": "تمرین فروشگاه",
        "prompt": "یه دیالوگ خرید لباس بین مشتری و فروشنده در فروشگاه طراحی کن",
      },
      {
        "icon": Icons.school_rounded,
        "label": "تست آموزشی",
        "prompt": "5 تا سوال تستی در مورد انقلاب مشروطه ایران با گزینه‌های چهارگزینه‌ای بساز",
      },
      {
        "icon": Icons.book_rounded,
        "label": "خلاصه کتاب",
        "prompt": "خلاصه‌ای از کتاب «چهار مینی‌مار» اثر علی‌محمد افشاری بده",
      },
      {
        "icon": Icons.chat_rounded,
        "label": "گفتگوی آموزشی",
        "prompt":
            "با من دربارهٔ تغییرات آب‌وهوایی گپ بزن، انگار یه معلم دلسوز هستی",
      },
      {
        "icon": Icons.analytics_rounded,
        "label": "تحلیل متن",
        "prompt": "این پاراگراف رو از نظر ساختار و دستور زبان تحلیل کن: «اگر من می‌دانستم، دیگر این کار را نمی‌کردم.»",
      },
      {
        "icon": Icons.question_answer_rounded,
        "label": "پرسش و پاسخ",
        "prompt": "تفاوت بین هوش مصنوعی ضعیف و هوش مصنوعی قوی چیه؟",
      },
      {
        "icon": Icons.edit_rounded,
        "label": "ویرایش متن",
        "prompt": "این متن رو ویرایش کن تا روان‌تر و حرفه‌ای‌تر بشه: «من خیلی دوست دارم کتاب بخونم ولی وقت ندارم.»",
      },
      {
        "icon": Icons.language_rounded,
        "label": "یادگیری زبان",
        "prompt": "یه تمرین مکالمه‌ای ساده انگلیسی برای سطح مبتدی دربارهٔ معرفی خودت بساز",
      },
    ];

    return SizedBox(
      height: 100,
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(
          children: suggestions.map<Widget>((sugg) {
            return Padding(
              padding: const EdgeInsets.only(right: 12.0, bottom: 8, top: 8),
              child: GestureDetector(
                onTap: () {
                  _messageController.text = sugg['prompt'].toString();
                },
                child: Container(
                  width: 120,
                  padding: const EdgeInsets.symmetric(vertical: 10),
                  decoration: BoxDecoration(
                    color: Theme.of(context).colorScheme.surfaceContainer,
                    borderRadius: BorderRadius.circular(16),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(alpha: 0.18),
                        blurRadius: 4,
                        offset: const Offset(0, 2),
                      ),
                    ],
                  ),
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(
                        sugg['icon'] as IconData,
                        size: 28,
                        color: Theme.of(context).colorScheme.onSurface,
                      ),
                      const SizedBox(height: 6),
                      Text(
                        sugg['label'].toString(),
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          color: Colors.black, // Fallback to black if onSurface is not defined
                          fontWeight: FontWeight.w600,
                          fontSize: 15,
                          letterSpacing: 0.1,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            );
          }).toList(),
        ),
      ),
    );
  }

  Widget _buildMessagesList(ChatState chatState, bool isDesktop) {
    return NotificationListener<ScrollNotification>(
      onNotification: _handleScrollNotification,
      child: ListView.builder(
        controller: _scrollController,
        padding: EdgeInsets.symmetric(
          horizontal: isDesktop ? 24 : 16,
          vertical: 16,
        ).add(const EdgeInsets.only(bottom: 100)),
        itemCount: chatState.messages.length,
        itemBuilder: (context, index) {
          if (chatState.isThinking
              ? index != (chatState.messages.length - 1)
              : true) {
            final message = chatState.messages[index];
            return _MessageBubble(
              message: message,
              isDesktop: isDesktop,
              onSuggestionTap: (suggestion) {
                _messageController.text = suggestion;
                _sendMessage(ref.read(chatProvider.notifier));
              },
            );
          } else {
            return const _TypingIndicator();
          }
        },
      ),
    );
  }

  Widget _buildInputArea(BuildContext context, ChatNotifier chatNotifier) {
    if (_isRecording) {
      return SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(24),
            child: BackdropFilter(
              filter: ImageFilter.blur(sigmaX: 10, sigmaY: 10),
              child: Container(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: [
                      Colors.white.withValues(alpha: 0.2),
                      Colors.white.withValues(alpha: 0.1),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(24),
                  border: Border.all(
                    color: Colors.white.withValues(alpha: 0.2),
                    width: 1.5,
                  ),
                ),
                child: VoiceRecorderWidget(
                  onRecordingComplete: _handleRecordingComplete,
                  onCancel: _handleRecordingCancel,
                  onAdd: () => _showUploadOptions(context),
                ),
              ),
            ),
          ),
        ),
      );
    }

    return SafeArea(
      top: false,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(24),
          child: BackdropFilter(
            filter: ImageFilter.blur(sigmaX: 10, sigmaY: 10),
            child: Container(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [
                    Colors.white.withValues(alpha: 0.2),
                    Colors.white.withValues(alpha: 0.1),
                  ],
                ),
                borderRadius: BorderRadius.circular(24),
                border: Border.all(
                  color: Colors.white.withValues(alpha: 0.2),
                  width: 1.5,
                ),
              ),
              child: Stack(
                children: [
                  Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8.0,
                      vertical: 6.0,
                    ).add(const EdgeInsets.only(left: 20)),
                    child: TextField(
                      controller: _messageController,
                      focusNode: _focusNode,
                      style: TextStyle(
                        color: Theme.of(context).colorScheme.onSurfaceVariant,
                      ),
                      textInputAction: TextInputAction.send,
                      onSubmitted: (_) => _sendMessage(chatNotifier),
                      maxLines: 5,
                      minLines: 3,
                      decoration: InputDecoration(
                        hintText: 'چی می خوای یادبگیری؟',
                        hintStyle: TextStyle(
                          color: Theme.of(context).colorScheme.onSurfaceVariant,
                        ),
                        border: InputBorder.none,
                        enabledBorder: InputBorder.none,
                        focusedBorder: InputBorder.none,
                        disabledBorder: InputBorder.none,
                        errorBorder: InputBorder.none,
                        focusedErrorBorder: InputBorder.none,
                        contentPadding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 12,
                        ),
                      ),
                    ),
                  ),
                  PositionedDirectional(
                    end: 8,
                    bottom: 8,
                    child: Column(
                      children: [
                        ValueListenableBuilder<TextEditingValue>(
                          valueListenable: _messageController,
                          builder: (context, value, child) {
                            final hasText = value.text.trim().isNotEmpty;
                            return AnimatedSwitcher(
                              duration: const Duration(milliseconds: 180),
                              transitionBuilder: (child, anim) =>
                                  ScaleTransition(scale: anim, child: child),
                              child: IconButton(
                                key: ValueKey('${hasText}_$_isTranscribing'),
                                onPressed: _isTranscribing
                                    ? null
                                    : hasText
                                    ? () => _sendMessage(chatNotifier)
                                    : _startDictation,
                                icon: _isTranscribing
                                    ? SizedBox(
                                        width: 22,
                                        height: 22,
                                        child: CircularProgressIndicator(
                                          strokeWidth: 2.4,
                                          valueColor:
                                              AlwaysStoppedAnimation<Color>(
                                                Theme.of(context)
                                                    .colorScheme
                                                    .primary,
                                              ),
                                        ),
                                      )
                                    : Icon(
                                        hasText
                                            ? Icons.keyboard_arrow_up_rounded
                                            : Icons.multitrack_audio_rounded,
                                        color: Theme.of(context)
                                            .colorScheme
                                            .onSurfaceVariant,
                                        size: 24,
                                      ),
                              ),
                            );
                          },
                        ),
                        IgnorePointer(
                          ignoring: _isTranscribing,
                          child: Opacity(
                            opacity: _isTranscribing ? 0.5 : 1,
                            child: PopupMenuButton<String>(
                              icon: Icon(
                                Icons.add_circle_outline,
                                color: Theme.of(context)
                                    .colorScheme
                                    .onSurfaceVariant,
                                size: 26,
                              ),
                              color: Colors.transparent,
                              elevation: 0,
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(16),
                              ),
                              onSelected: (value) =>
                                  _onPlusMenuSelected(value, context),
                              itemBuilder: (ctx) => [
                                PopupMenuItem(
                                  value: 'upload',
                                  child: ClipRRect(
                                    borderRadius: BorderRadius.circular(12),
                                    child: BackdropFilter(
                                      filter: ImageFilter.blur(
                                        sigmaX: 10,
                                        sigmaY: 10,
                                      ),
                                      child: Container(
                                        decoration: BoxDecoration(
                                          gradient: LinearGradient(
                                            begin: Alignment.topLeft,
                                            end: Alignment.bottomRight,
                                            colors: [
                                              Colors.white.withValues(
                                                alpha: 0.2,
                                              ),
                                              Colors.white.withValues(
                                                alpha: 0.1,
                                              ),
                                            ],
                                          ),
                                          borderRadius: BorderRadius.circular(
                                            12,
                                          ),
                                          border: Border.all(
                                            color: Colors.white.withValues(
                                              alpha: 0.2,
                                            ),
                                            width: 1.5,
                                          ),
                                        ),
                                        padding: const EdgeInsets.symmetric(
                                          horizontal: 16,
                                          vertical: 12,
                                        ),
                                        child: Row(
                                          children: [
                                            Icon(
                                              Icons.upload_file_rounded,
                                              size: 20,
                                              color: Theme.of(context)
                                                  .colorScheme
                                                  .onSurfaceVariant,
                                            ),
                                            const SizedBox(width: 12),
                                            Text(
                                              'Upload media',
                                              style: TextStyle(
                                                color: Theme.of(context)
                                                    .colorScheme
                                                    .onSurfaceVariant,
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                                const PopupMenuItem(
                                  height: 8,
                                  enabled: false,
                                  child: SizedBox.shrink(),
                                ),
                                PopupMenuItem(
                                  value: 'youtube',
                                  child: ClipRRect(
                                    borderRadius: BorderRadius.circular(12),
                                    child: BackdropFilter(
                                      filter: ImageFilter.blur(
                                        sigmaX: 10,
                                        sigmaY: 10,
                                      ),
                                      child: Container(
                                        decoration: BoxDecoration(
                                          gradient: LinearGradient(
                                            begin: Alignment.topLeft,
                                            end: Alignment.bottomRight,
                                            colors: [
                                              Colors.white.withValues(
                                                alpha: 0.2,
                                              ),
                                              Colors.white.withValues(
                                                alpha: 0.1,
                                              ),
                                            ],
                                          ),
                                          borderRadius: BorderRadius.circular(
                                            12,
                                          ),
                                          border: Border.all(
                                            color: Colors.white.withValues(
                                              alpha: 0.2,
                                            ),
                                            width: 1.5,
                                          ),
                                        ),
                                        padding: const EdgeInsets.symmetric(
                                          horizontal: 16,
                                          vertical: 12,
                                        ),
                                        child: Row(
                                          children: [
                                            Icon(
                                              Icons.link_rounded,
                                              size: 20,
                                              color: Theme.of(context)
                                                  .colorScheme
                                                  .onSurfaceVariant,
                                            ),
                                            const SizedBox(width: 12),
                                            Text(
                                              'Enter YouTube link',
                                              style: TextStyle(
                                                color: Theme.of(context)
                                                    .colorScheme
                                                    .onSurfaceVariant,
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  void _sendMessage(ChatNotifier chatNotifier) {
    if (_isTranscribing || _isRecording) {
      return;
    }
    final chatState = ref.read(chatProvider);
    if (chatState.isMessagesLoading) {
      _showSnackBar('گفتگو در حال بارگذاری است.');
      return;
    }
    final message = _messageController.text.trim();
    if (message.isNotEmpty) {
      chatNotifier.sendMessage(message);
      _messageController.clear();
      Future.delayed(const Duration(milliseconds: 100), _scrollToBottom);
    }
  }

  void _onPlusMenuSelected(String value, BuildContext context) {
    switch (value) {
      case 'upload':
        _showUploadOptions(context);
        break;
      case 'youtube':
        _showYoutubeDialog(context);
        break;
    }
  }

  Future<void> _pickImage(ImageSource source) async {
    try {
      final XFile? image = await _picker.pickImage(
        source: source,
        maxWidth: 1920,
        maxHeight: 1080,
        imageQuality: 85,
      );

      if (image != null && mounted) {
        final chatNotifier = ref.read(chatProvider.notifier);
        chatNotifier.sendImageMessage(image.path);
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to pick image: $e'),
            backgroundColor: Theme.of(context).colorScheme.error,
          ),
        );
      }
    }
  }

  void _showUploadOptions(BuildContext context) {
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      elevation: 0,
      builder: (ctx) {
        return Container(
          margin: const EdgeInsets.all(16),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(24),
            child: BackdropFilter(
              filter: ImageFilter.blur(sigmaX: 10, sigmaY: 10),
              child: Container(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: [
                      Colors.white.withValues(alpha: 0.2),
                      Colors.white.withValues(alpha: 0.1),
                    ],
                  ),
                  borderRadius: BorderRadius.circular(24),
                  border: Border.all(
                    color: Colors.white.withValues(alpha: 0.2),
                    width: 1.5,
                  ),
                ),
                child: SafeArea(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const SizedBox(height: 8),
                      Container(
                        width: 40,
                        height: 4,
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.3),
                          borderRadius: BorderRadius.circular(2),
                        ),
                      ),
                      const SizedBox(height: 16),
                      ListTile(
                        leading: Icon(
                          Icons.photo_library_outlined,
                          color: Theme.of(context).colorScheme.onSurfaceVariant,
                        ),
                        title: Text(
                          'Choose from gallery',
                          style: TextStyle(
                            color: Theme.of(context)
                                .colorScheme
                                .onSurfaceVariant,
                          ),
                        ),
                        onTap: () {
                          Navigator.pop(ctx);
                          _pickImage(ImageSource.gallery);
                        },
                      ),
                      Divider(
                        height: 1,
                        thickness: 1,
                        color: Colors.white.withValues(alpha: 0.1),
                        indent: 16,
                        endIndent: 16,
                      ),
                      ListTile(
                        leading: Icon(
                          Icons.camera_alt_outlined,
                          color: Theme.of(context).colorScheme.onSurfaceVariant,
                        ),
                        title: Text(
                          'Take a photo',
                          style: TextStyle(
                            color: Theme.of(context)
                                .colorScheme
                                .onSurfaceVariant,
                          ),
                        ),
                        onTap: () {
                          Navigator.pop(ctx);
                          _pickImage(ImageSource.camera);
                        },
                      ),
                      const SizedBox(height: 8),
                    ],
                  ),
                ),
              ),
            ),
          ),
        );
      },
    );
  }

  void _showYoutubeDialog(BuildContext context) {
    final controller = TextEditingController();
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Enter YouTube link'),
        content: TextField(
          controller: controller,
          decoration: const InputDecoration(hintText: 'https://youtu.be/... '),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () {
              final link = controller.text.trim();
              Navigator.pop(ctx);
              if (link.isNotEmpty) {
                _messageController.text = link;
              }
            },
            child: const Text('Insert'),
          ),
        ],
      ),
    );
  }
}

// Message Bubble Widget
class _MessageBubble extends StatelessWidget {
  final ChatMessage message;
  final bool isDesktop;
  final Function(String)? onSuggestionTap;
  const _MessageBubble({
    required this.message,
    required this.isDesktop,
    this.onSuggestionTap,
  });

  String _formatToolsUsed(List<Map<String, dynamic>> tools) {
    final labels = tools
        .map(_formatToolLabel)
        .where((label) => label.trim().isNotEmpty && label != 'unknown')
        .toList();
    if (labels.isEmpty) {
      return 'Tools: unknown';
    }
    return 'Tools: ${labels.join(', ')}';
  }

  String _formatToolLabel(Map<String, dynamic> tool) {
    final name = tool['toolName']?.toString() ?? 'unknown';
    final status = tool['toolStatus']?.toString();
    if (status == 'completed') {
      return '$name (done)';
    }
    if (status == 'requested') {
      return '$name (running)';
    }
    return name;
  }

  void _openMarkdownLink(String? href) {
    if (href == null || href.trim().isEmpty) {
      return;
    }
    final uri = Uri.tryParse(href);
    if (uri == null) {
      return;
    }
    if (uri.scheme != 'http' && uri.scheme != 'https') {
      return;
    }
    unawaited(launchUrl(uri, mode: LaunchMode.externalApplication));
  }

  Widget _buildMarkdownMessage(
    BuildContext context,
    TextStyle messageTextStyle,
  ) {
    final theme = Theme.of(context);
    final isUser = message.isUser;
    final linkColor = isUser ? Colors.white : theme.colorScheme.primary;
    final inlineCodeBackground = isUser
        ? Colors.black.withValues(alpha: 0.2)
        : theme.colorScheme.surfaceContainerHighest.withValues(alpha: 0.7);
    final codeBlockBackground = isUser
        ? Colors.black.withValues(alpha: 0.25)
        : theme.colorScheme.surfaceContainerHighest.withValues(alpha: 0.6);
    final codeBorderColor = isUser
        ? Colors.white.withValues(alpha: 0.12)
        : theme.colorScheme.outlineVariant.withValues(alpha: 0.5);
    final codeTheme = isUser ? atomOneDarkTheme : atomOneLightTheme;
    final codeTextStyle = TextStyle(
      fontFamily: 'monospace',
      fontSize: 13,
      color: isUser ? Colors.white : theme.colorScheme.onSurface,
    );

    return MarkdownBody(
      data: message.content,
      selectable: true,
      softLineBreak: true,
      extensionSet: md.ExtensionSet.gitHubFlavored,
      onTapLink: (text, href, title) => _openMarkdownLink(href),
      styleSheet: MarkdownStyleSheet.fromTheme(theme).copyWith(
        p: messageTextStyle,
        a: messageTextStyle.copyWith(
          color: linkColor,
          decoration: TextDecoration.underline,
        ),
        code: messageTextStyle.copyWith(
          fontFamily: 'monospace',
          fontSize: 13,
          backgroundColor: inlineCodeBackground,
        ),
        blockquote: messageTextStyle.copyWith(
          color: messageTextStyle.color?.withValues(alpha: 0.85),
        ),
        blockquoteDecoration: BoxDecoration(
          color: inlineCodeBackground,
          borderRadius: BorderRadius.circular(6),
        ),
        blockquotePadding: const EdgeInsets.symmetric(
          horizontal: 12,
          vertical: 8,
        ),
        listBullet: messageTextStyle,
        h1: messageTextStyle.copyWith(
          fontSize: 18,
          fontWeight: FontWeight.w600,
        ),
        h2: messageTextStyle.copyWith(
          fontSize: 16,
          fontWeight: FontWeight.w600,
        ),
        h3: messageTextStyle.copyWith(
          fontSize: 15,
          fontWeight: FontWeight.w600,
        ),
        codeblockDecoration: BoxDecoration(
          color: codeBlockBackground,
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: codeBorderColor),
        ),
        codeblockPadding: const EdgeInsets.all(12),
      ),
      builders: {
        'pre': _MarkdownCodeBlockBuilder(
          theme: codeTheme,
          backgroundColor: codeBlockBackground,
          borderColor: codeBorderColor,
          textStyle: codeTextStyle,
        ),
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final isUser = message.isUser;
    final messageTextStyle = TextStyle(
      color: isUser ? Colors.white : Theme.of(context).colorScheme.onSurface,
      fontSize: 14,
      fontFamily: 'IRANSans',
    );
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Row(
        mainAxisAlignment: isUser
            ? MainAxisAlignment.end
            : MainAxisAlignment.start,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (!isUser) ...[
            _buildAvatar(context, isUser),
            const SizedBox(width: 8),
          ],
          Flexible(
            child: Column(
              crossAxisAlignment: isUser
                  ? CrossAxisAlignment.end
                  : CrossAxisAlignment.start,
              children: [
                Container(
                  constraints: BoxConstraints(maxWidth: isDesktop ? 500 : 280),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 16,
                    vertical: 12,
                  ),
                  decoration: BoxDecoration(
                    color: isUser
                        ? Theme.of(context).colorScheme.primary
                        : Theme.of(context).colorScheme.primary.withAlpha(30),
                    borderRadius: BorderRadius.only(
                      topLeft: Radius.circular(isUser ? 4 : 16),
                      topRight: Radius.circular(isUser ? 16 : 4),
                      bottomLeft: const Radius.circular(16),
                      bottomRight: const Radius.circular(16),
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      if (message.imagePath != null)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 8.0),
                          child: ClipRRect(
                            borderRadius: BorderRadius.circular(8),
                            child: kIsWeb
                                ? Image.network(
                                    message.imagePath!,
                                    fit: BoxFit.cover,
                                    width: 200,
                                  )
                                : Image.file(
                                    File(message.imagePath!),
                                    fit: BoxFit.cover,
                                    width: 200,
                                  ),
                          ),
                        ),
                      if (message.toolsUsed != null &&
                          message.toolsUsed!.isNotEmpty)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 8.0),
                          child: Text(
                            _formatToolsUsed(message.toolsUsed!),
                            style: TextStyle(
                              fontSize: 10,
                              color: Theme.of(context)
                                  .colorScheme
                                  .onSurfaceVariant
                                  .withValues(alpha: 0.7),
                            ),
                          ),
                        ),
                      if (!isUser && message.status == MessageStatus.sending)
                        _StreamingMessageContent(
                          text: message.content,
                          textStyle: messageTextStyle,
                        )
                      else if (message.content.isNotEmpty)
                        _buildMarkdownMessage(context, messageTextStyle),
                      if (!isUser && message.suggestions != null) ...[
                        const SizedBox(height: 12),
                        Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: message.suggestions!.map((suggestion) {
                            return InkWell(
                              onTap: () => onSuggestionTap?.call(suggestion),
                              borderRadius: BorderRadius.circular(16),
                              child: Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 12,
                                  vertical: 6,
                                ),
                                decoration: BoxDecoration(
                                  color: Theme.of(context)
                                      .colorScheme
                                      .primaryContainer,
                                  borderRadius: BorderRadius.circular(16),
                                  border: Border.all(
                                    color: Theme.of(context).colorScheme.primary
                                        .withValues(alpha: 0.3),
                                  ),
                                ),
                                child: Text(
                                  suggestion,
                                  style: TextStyle(
                                    color: Theme.of(context)
                                        .colorScheme
                                        .primary,
                                    fontSize: 12,
                                    fontFamily: 'IRANSans',
                                  ),
                                ),
                              ),
                            );
                          }).toList(),
                        ),
                      ],
                    ],
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  DateFormat('HH:mm').format(message.timestamp),
                  style: Theme.of(context).textTheme.labelSmall,
                ),
              ],
            ),
          ),
          if (isUser) ...[
            const SizedBox(width: 8),
            _buildAvatar(context, isUser),
          ],
        ],
      ),
    );
  }

  Widget _buildAvatar(BuildContext context, bool isUser) {
    return Container(
      width: 32,
      height: 32,
      decoration: BoxDecoration(
        color: isUser
            ? theme_provider.M3Theme.warning
            : Theme.of(context).colorScheme.primary,
        shape: BoxShape.circle,
      ),
      child: Icon(
        isUser ? Icons.person : Icons.auto_awesome,
        size: 18,
        color: Colors.white,
      ),
    );
  }
}

class _MarkdownCodeBlockBuilder extends MarkdownElementBuilder {
  final Map<String, TextStyle> theme;
  final Color backgroundColor;
  final Color borderColor;
  final TextStyle textStyle;
  final EdgeInsets padding;
  final BorderRadius borderRadius;

  _MarkdownCodeBlockBuilder({
    required this.theme,
    required this.backgroundColor,
    required this.borderColor,
    required this.textStyle,
  }) : padding = const EdgeInsets.all(12),
       borderRadius = const BorderRadius.all(Radius.circular(8));

  @override
  Widget visitElementAfter(md.Element element, TextStyle? preferredStyle) {
    final language = _extractLanguage(element);
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.symmetric(vertical: 6),
      padding: padding,
      decoration: BoxDecoration(
        color: backgroundColor,
        borderRadius: borderRadius,
        border: Border.all(color: borderColor),
      ),
      child: HighlightView(
        element.textContent,
        language: language.isEmpty ? 'plaintext' : language,
        theme: theme,
        padding: EdgeInsets.zero,
        textStyle: textStyle,
      ),
    );
  }

  String _extractLanguage(md.Element element) {
    String? className;
    for (final child in element.children ?? const []) {
      if (child is md.Element && child.tag == 'code') {
        className = child.attributes['class'];
        break;
      }
    }
    className ??= element.attributes['class'];
    if (className == null) {
      return '';
    }
    final match = RegExp(r'language-([A-Za-z0-9_+-]+)').firstMatch(className);
    if (match != null) {
      return match.group(1) ?? '';
    }
    if (className.startsWith('language-')) {
      return className.substring('language-'.length);
    }
    return '';
  }
}

// Typing Indicator Widget
class _TypingIndicator extends StatefulWidget {
  const _TypingIndicator();

  @override
  State<_TypingIndicator> createState() => _TypingIndicatorState();
}

class _TypingIndicatorState extends State<_TypingIndicator> {
  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.start,
        children: [
          Container(
            width: 32,
            height: 32,
            decoration: BoxDecoration(
              color: Theme.of(context).colorScheme.primary,
              shape: BoxShape.circle,
            ),
            child: const Icon(
              Icons.auto_awesome,
              size: 18,
              color: Colors.white,
            ),
          ),
          const SizedBox(width: 8),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            decoration: BoxDecoration(
              color: Theme.of(context).colorScheme.surfaceContainer,
              borderRadius: const BorderRadius.only(
                topLeft: Radius.circular(16),
                topRight: Radius.circular(16),
                bottomLeft: Radius.circular(4),
                bottomRight: Radius.circular(16),
              ),
            ),
            child: _TypingDots(
              color: Theme.of(context).colorScheme.onSurfaceVariant,
            ),
          ),
        ],
      ),
    );
  }
}

class _StreamingMessageContent extends StatelessWidget {
  final String text;
  final TextStyle textStyle;

  const _StreamingMessageContent({required this.text, required this.textStyle});

  @override
  Widget build(BuildContext context) {
    final cursorColor = Theme.of(context).colorScheme.onSurfaceVariant;
    final cursorHeight = (textStyle.fontSize ?? 14) * 1.15;
    return SelectableText.rich(
      TextSpan(
        style: textStyle,
        children: [
          TextSpan(text: text),
          WidgetSpan(
            alignment: PlaceholderAlignment.baseline,
            baseline: TextBaseline.alphabetic,
            child: _TypingCursor(color: cursorColor, height: cursorHeight),
          ),
        ],
      ),
    );
  }
}

class _TypingDots extends StatefulWidget {
  final double dotSize;
  final double spacing;
  final Color color;
  final double minOpacity;
  final double maxOpacity;
  final Duration duration;

  const _TypingDots({required this.color})
    : dotSize = 8,
      spacing = 2,
      minOpacity = 0.3,
      maxOpacity = 1.0,
      duration = const Duration(milliseconds: 1500);

  @override
  State<_TypingDots> createState() => _TypingDotsState();
}

class _TypingDotsState extends State<_TypingDots>
    with SingleTickerProviderStateMixin {
  late AnimationController _controller;
  late Animation<double> _animation;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(duration: widget.duration, vsync: this)
      ..repeat();
    _animation = CurvedAnimation(parent: _controller, curve: Curves.easeInOut);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _animation,
      builder: (context, child) {
        return Row(
          children: List.generate(3, (index) {
            final delay = index * 0.2;
            final value = (_animation.value - delay).clamp(0.0, 1.0);
            final opacity =
                widget.minOpacity +
                ((widget.maxOpacity - widget.minOpacity) * value);
            return Container(
              margin: EdgeInsets.symmetric(horizontal: widget.spacing),
              width: widget.dotSize,
              height: widget.dotSize,
              decoration: BoxDecoration(
                color: widget.color.withValues(alpha: opacity),
                shape: BoxShape.circle,
              ),
            );
          }),
        );
      },
    );
  }
}

class _TypingCursor extends StatefulWidget {
  final Color color;
  final double height;
  final double width;
  final double radius;
  final Duration duration;

  const _TypingCursor({required this.color, required this.height})
    : width = 2,
      radius = 1,
      duration = const Duration(milliseconds: 700);

  @override
  State<_TypingCursor> createState() => _TypingCursorState();
}

class _TypingCursorState extends State<_TypingCursor>
    with SingleTickerProviderStateMixin {
  late AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(duration: widget.duration, vsync: this)
      ..repeat(reverse: true);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return FadeTransition(
      opacity: Tween<double>(begin: 1, end: 0.1).animate(_controller),
      child: Container(
        width: widget.width,
        height: widget.height,
        margin: const EdgeInsets.only(left: 2),
        decoration: BoxDecoration(
          color: widget.color,
          borderRadius: BorderRadius.circular(widget.radius),
        ),
      ),
    );
  }
}
