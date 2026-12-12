Feature: Smart Library smoke tests
  Baseline checks for the Smart Library app. Story-specific scenarios go in
  features/library-EPMEDUAI-<number>.feature, one file per story.

  Background:
    Given I open the Smart Library app

  Scenario: Add a new book
    When I add a book with a unique ISBN
    Then I see the message "Book added"

  Scenario: Reject a duplicate ISBN
    Given a book with a unique ISBN already exists
    When I add another book with the same ISBN
    Then I see the message "already exists"

  Scenario: Reject an invalid member email
    When I open the "members" tab
    And I add a member with the email "not-an-email"
    Then I see the message "Invalid email format"

  Scenario: Search members by name
    Given a member named "Search Target" exists
    When I open the "members" tab
    And I search members for "Search Target"
    Then the members table shows "Search Target"

  Scenario: Issue a loan with a 14-day due date
    Given an available book and a member exist
    When I open the "loans" tab
    And I issue a loan for that book to that member
    Then I see the message "issued"
    And the loan is due 14 days from today
