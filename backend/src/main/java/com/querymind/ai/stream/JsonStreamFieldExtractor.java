package com.querymind.ai.stream;

import java.util.function.BiConsumer;

/**
 * Incremental streaming extractor for QueryMind's structured JSON response fields:
 * {@code sql}, {@code explanation}, and {@code clarificationQuestions}.
 *
 * <p>As tokens arrive from the AI provider, this emits decoded character deltas for the
 * active field immediately so the UI renders readable SQL and explanation text in real time
 * rather than raw JSON braces or escaped sequences.
 */
public final class JsonStreamFieldExtractor {

    private enum State {
        TOP,
        KEY,
        AFTER_KEY,
        VALUE_START,
        STRING_VALUE,
        ARRAY_WAIT_VALUE,
        ARRAY_STRING_VALUE
    }

    private final BiConsumer<String, String> onFieldDelta;
    private State state = State.TOP;
    private boolean escaped = false;
    private boolean inUnicode = false;
    private final StringBuilder unicodeBuf = new StringBuilder(4);
    private final StringBuilder keyBuf = new StringBuilder(32);
    private String activeField = null;
    private int depth = 0;

    public JsonStreamFieldExtractor(BiConsumer<String, String> onFieldDelta) {
        this.onFieldDelta = onFieldDelta;
    }

    public void accept(String chunk) {
        if (chunk == null || chunk.isEmpty()) {
            return;
        }
        StringBuilder emitted = new StringBuilder();
        String emittedField = null;

        for (int i = 0; i < chunk.length(); i++) {
            char c = chunk.charAt(i);

            switch (state) {
                case TOP -> {
                    if (c == '{') {
                        depth++;
                        if (depth == 1) {
                            state = State.TOP;
                        }
                    } else if (c == '}') {
                        depth = Math.max(0, depth - 1);
                    } else if (c == '"' && depth == 1) {
                        keyBuf.setLength(0);
                        escaped = false;
                        state = State.KEY;
                    }
                }
                case KEY -> {
                    if (escaped) {
                        keyBuf.append(c);
                        escaped = false;
                    } else if (c == '\\') {
                        escaped = true;
                    } else if (c == '"') {
                        activeField = mapField(keyBuf.toString());
                        state = State.AFTER_KEY;
                    } else {
                        keyBuf.append(c);
                    }
                }
                case AFTER_KEY -> {
                    if (c == ':') {
                        state = State.VALUE_START;
                    } else if (!Character.isWhitespace(c)) {
                        state = State.TOP;
                        activeField = null;
                    }
                }
                case VALUE_START -> {
                    if (Character.isWhitespace(c)) {
                        continue;
                    }
                    if (c == '"') {
                        escaped = false;
                        inUnicode = false;
                        unicodeBuf.setLength(0);
                        state = State.STRING_VALUE;
                    } else if (c == '[') {
                        if ("clarification".equals(activeField)) {
                            state = State.ARRAY_WAIT_VALUE;
                        } else {
                            activeField = null;
                            state = State.TOP;
                        }
                    } else {
                        // Boolean, number, null, or nested object
                        if (c == '{') {
                            depth++;
                        }
                        activeField = null;
                        state = State.TOP;
                    }
                }
                case STRING_VALUE, ARRAY_STRING_VALUE -> {
                    if (inUnicode) {
                        unicodeBuf.append(c);
                        if (unicodeBuf.length() == 4) {
                            try {
                                char decoded = (char) Integer.parseInt(unicodeBuf.toString(), 16);
                                if (activeField != null) {
                                    if (emittedField != null && !emittedField.equals(activeField)) {
                                        flush(emittedField, emitted);
                                    }
                                    emittedField = activeField;
                                    emitted.append(decoded);
                                }
                            } catch (NumberFormatException ignored) {
                                // Skip malformed escape sequence during streaming preview.
                            }
                            unicodeBuf.setLength(0);
                            inUnicode = false;
                        }
                    } else if (escaped) {
                        char decoded = switch (c) {
                            case 'n' -> '\n';
                            case 'r' -> '\r';
                            case 't' -> '\t';
                            case '"' -> '"';
                            case '\\' -> '\\';
                            case '/' -> '/';
                            case 'b' -> '\b';
                            case 'f' -> '\f';
                            case 'u' -> {
                                inUnicode = true;
                                yield 0;
                            }
                            default -> c;
                        };
                        escaped = false;
                        if (!inUnicode && activeField != null) {
                            if (emittedField != null && !emittedField.equals(activeField)) {
                                flush(emittedField, emitted);
                            }
                            emittedField = activeField;
                            emitted.append(decoded);
                        }
                    } else if (c == '\\') {
                        escaped = true;
                    } else if (c == '"') {
                        flush(emittedField, emitted);
                        emittedField = null;
                        if (state == State.ARRAY_STRING_VALUE) {
                            onFieldDelta.accept("clarification", "\n");
                            state = State.ARRAY_WAIT_VALUE;
                        } else {
                            activeField = null;
                            state = State.TOP;
                        }
                    } else if (activeField != null) {
                        if (emittedField != null && !emittedField.equals(activeField)) {
                            flush(emittedField, emitted);
                        }
                        emittedField = activeField;
                        emitted.append(c);
                    }
                }
                case ARRAY_WAIT_VALUE -> {
                    if (c == '"') {
                        escaped = false;
                        inUnicode = false;
                        unicodeBuf.setLength(0);
                        state = State.ARRAY_STRING_VALUE;
                    } else if (c == ']') {
                        activeField = null;
                        state = State.TOP;
                    }
                }
            }
        }

        flush(emittedField, emitted);
    }

    private void flush(String field, StringBuilder buf) {
        if (field != null && !buf.isEmpty()) {
            onFieldDelta.accept(field, buf.toString());
            buf.setLength(0);
        }
    }

    private String mapField(String key) {
        return switch (key) {
            case "sql" -> "sql";
            case "explanation" -> "explanation";
            case "clarificationQuestions" -> "clarification";
            default -> null;
        };
    }
}
