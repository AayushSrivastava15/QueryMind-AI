package com.querymind.execution;

public enum ExecutionOutcome {
    SUCCEEDED,
    ROLLED_BACK,
    FAILED,
    TIMED_OUT,
    INDETERMINATE
}
