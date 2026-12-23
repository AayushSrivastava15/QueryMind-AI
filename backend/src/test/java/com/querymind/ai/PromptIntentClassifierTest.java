package com.querymind.ai;

import static org.assertj.core.api.Assertions.assertThat;

import com.querymind.connection.DatabaseEngine;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class PromptIntentClassifierTest {

    private final PromptIntentClassifier classifier = new PromptIntentClassifier();

    @ParameterizedTest
    @ValueSource(strings = {
            "hi",
            "Hi!",
            "hello",
            "HELLO!!!",
            "hey there",
            "yo",
            "good morning",
            "namaste",
            "hiii"
    })
    void classifiesGreetingsAsConversational(String prompt) {
        Optional<AiSqlCandidate> result = classifier.classifyNonSql(prompt, DatabaseEngine.ORACLE);
        assertThat(result).isPresent();
        AiSqlCandidate candidate = result.get();
        assertThat(candidate.needsClarification()).isFalse();
        assertThat(candidate.sql()).isNull();
        assertThat(candidate.explanation()).contains("ORACLE");
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "thanks",
            "Thank you!",
            "thx",
            "bye",
            "goodbye",
            "see you",
            "ok",
            "okay!",
            "got it",
            "awesome"
    })
    void classifiesCourtesyAndAcknowledgementsAsConversational(String prompt) {
        Optional<AiSqlCandidate> result = classifier.classifyNonSql(prompt, DatabaseEngine.POSTGRESQL);
        assertThat(result).isPresent();
        assertThat(result.get().needsClarification()).isFalse();
        assertThat(result.get().sql()).isNull();
        assertThat(result.get().explanation()).isNotBlank();
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "help",
            "what can you do?",
            "who are you",
            "how does this work"
    })
    void classifiesHelpQuestionsAsConversational(String prompt) {
        Optional<AiSqlCandidate> result = classifier.classifyNonSql(prompt, DatabaseEngine.POSTGRESQL);
        assertThat(result).isPresent();
        assertThat(result.get().needsClarification()).isFalse();
        assertThat(result.get().sql()).isNull();
        assertThat(result.get().explanation()).contains("SELECT");
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "",
            "   ",
            "???",
            "...",
            "---",
            "!@#$%"
    })
    void classifiesEmptyOrPunctuationOnlyInput(String prompt) {
        Optional<AiSqlCandidate> result = classifier.classifyNonSql(prompt, DatabaseEngine.ORACLE);
        assertThat(result).isPresent();
        assertThat(result.get().sql()).isNull();
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "hi, show me all orders",
            "hello count customers",
            "ok now filter by active",
            "help me find overdue invoices",
            "show all data",
            "all",
            "top 10",
            "SELECT 1 FROM DUAL",
            "delete from orders where id = 5",
            "what tables are in this schema?"
    })
    void doesNotInterceptRealDatabasePrompts(String prompt) {
        assertThat(classifier.classifyNonSql(prompt, DatabaseEngine.ORACLE)).isEmpty();
    }

    @Test
    void handlesNullEngineGracefully() {
        Optional<AiSqlCandidate> result = classifier.classifyNonSql("hi", null);
        assertThat(result).isPresent();
        assertThat(result.get().explanation()).contains("SQL");
    }
}
