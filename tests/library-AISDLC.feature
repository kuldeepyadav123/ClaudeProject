Feature: Library application stories
  As a library user
  I want to search, borrow, return, and manage loans
  So that library resources remain accurate

  Scenario: Filter books by title
    Given the library has books named "Clean Code" and "Design Patterns"
    When I filter books by "Code"
    Then "Clean Code" is included in the results
    And "Design Patterns" is excluded from the results

  Scenario: Sort books by title
    Given the library has books named "Design Patterns" and "Clean Code"
    When I sort books by title ascending
    Then "Clean Code" appears before "Design Patterns"

  Scenario: Reject a loan for an unavailable book
    Given a book named "Clean Code" is unavailable
    When a member requests to borrow "Clean Code"
    Then the system rejects the loan
    And shows an availability error

  Scenario: Record a successful loan
    Given a member exists
    And a book named "Clean Code" is available
    When the member borrows "Clean Code"
    Then the loan is recorded
    And the book is marked unavailable

  Scenario: Record a successful return
    Given a member has an active loan for "Clean Code"
    When the member returns "Clean Code"
    Then the loan is marked returned
    And the book is marked available
