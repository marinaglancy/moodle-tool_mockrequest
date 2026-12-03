# Mock request (tool_mockrequest)

A developer tool for reproducing security issues. It sends requests that a user could craft
themselves and shows the response.

- **Session**: sends a request to any local URL with the current user's cookies and sesskey,
  for example to test an AJAX web service function for IDOR.
- **Web service**: calls any web service function over REST with a token, the way an external
  system would. It also lets site administrators quickly set up web services and create tokens
  for any user.
- **MobileApp WS**: calls the functions of the mobile app service with a token that a user gets with
  their username and password, the way the mobile app does. Site administrators can quickly enable
  web services for mobile devices.

The page is at `/admin/tool/mockrequest/index.php`, linked from Site administration > Development.
It is available to any user, including users who are not logged in, but only when developer
debugging is enabled.
