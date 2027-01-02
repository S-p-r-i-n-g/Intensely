// Hands an email link over to the iPhone app. Mail apps only let a web page open
// another app after a tap, so this needs a button.
(function () {
  var isReset = /reset-password/.test(window.location.pathname);
  // Supabase puts errors after a # as well
  var params = new URLSearchParams(window.location.search + '&' + window.location.hash.slice(1));
  var code = params.get('code');
  var flowId = params.get('sb_flow_id');
  var show = function (id, text) {
    var element = document.getElementById(id);
    if (text) element.textContent = text;
    element.hidden = false;
  };

  if (!code) {
    show('title', isReset ? "This link didn't work" : 'Log in to Intensely');
    show(
      'message',
      isReset
        ? 'It has expired or was already used. In the Intensely app, choose "Forgot Password?" to get a new one.'
        : 'This link was already used or has expired. Your email is probably confirmed, so open the app and log in with your email and password. If that does not work, sign up again to get a new link.'
    );
    document.getElementById('open').href = 'intensely://';
    show('action');
    return;
  }

  show('title', isReset ? 'Choose a new password' : 'Your email is confirmed');
  show('message', isReset ? 'Continue in the Intensely app.' : 'You can start using Intensely.');
  document.getElementById('open').href =
    'intensely://' + (isReset ? 'reset-password' : 'confirmed') + '?code=' + encodeURIComponent(code) +
    // Tells the app which of its requests this link belongs to
    (flowId ? '&sb_flow_id=' + encodeURIComponent(flowId) : '');
  show('action');
  show(
    'hint',
    isReset
      ? 'Nothing happens? Open this email on the iPhone where you asked for the new password.'
      : 'Nothing happens? Open Intensely on your iPhone and log in with your email and password.'
  );
})();
