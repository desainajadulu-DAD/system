package id.desainajadulu.fitur.asisten.pustaka

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.platform.LocalUriHandler
import com.openui.annotations.OpenUIComponent
import com.openui.annotations.OpenUIName
import com.openui.compose.OpenUIBinding
import com.openui.compose.OpenUIChildren
import com.openui.compose.OpenUIForm
import com.openui.compose.OpenUIRules
import com.openui.compose.rememberOpenUIField
import id.desainajadulu.core.desain.TokenDad
import id.desainajadulu.core.desain.komponen.TombolTeks

// Komponen formulir dan tautan sumber untuk jawaban asisten.

/** A form. Put its TextField components and its submit Button directly in children. */
@OpenUIName("Form")
@OpenUIComponent
@Composable
fun FormulirJawaban(name: String, children: OpenUIChildren, modifier: Modifier = Modifier) {
    OpenUIForm(name) {
        Column(modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(TokenDad.Jarak.j3)) {
            children.forEach { it.Content() }
        }
    }
}

/** A text input inside a Form. name is the field key; label is shown above it. */
@OpenUIName("TextField")
@OpenUIComponent
@Composable
fun IsianTeksJawaban(
    name: String,
    label: String,
    rules: OpenUIRules? = null,
    value: OpenUIBinding<String?>,
    modifier: Modifier = Modifier
) {
    val isian = rememberOpenUIField(name, value, rules)
    OutlinedTextField(
        value = isian.value.orEmpty(),
        onValueChange = { isian.value = it },
        modifier = modifier.fillMaxWidth().onFocusChanged { isian.focusChanged(it.isFocused) },
        label = { Text(label) },
        enabled = isian.enabled,
        isError = isian.error != null,
        supportingText = isian.error?.let { pesan -> { Text(pesan) } }
    )
}

/** A link to a web source used in the answer. Always cite web search results with this. */
@OpenUIName("SourceLink")
@OpenUIComponent
@Composable
fun TautanSumber(title: String, url: String, modifier: Modifier = Modifier) {
    val pembuka = LocalUriHandler.current
    // Hanya tautan https yang dibuka; selain itu tombol nonaktif.
    val aman = url.startsWith("https://")
    Column(modifier) {
        TombolTeks(title, { if (aman) pembuka.openUri(url) }, aktif = aman)
        Text(url, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}
